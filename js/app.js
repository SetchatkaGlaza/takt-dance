/* ТАКТ - школа танца. Скрипты сайта. */
(function () {
  'use strict';
  const D = window.TAKT;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const G = window.gsap;
  const hasG = !!(G && window.ScrollTrigger);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const ZOOM = hasG && !RM;
  const root = document.documentElement;
  const DAYS = ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const DSHORT = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const AGE_SHORT = { kids4: '4-6 лет', kids7: '7-11', teens: '12-16', adults: 'взрослые' };
  const dirById = {}; D.dirs.forEach(d => { dirById[d.id] = d; });
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad2 = n => String(n).padStart(2, '0');
  const clamp01 = v => Math.max(0, Math.min(1, v));
  if (hasG) { G.registerPlugin(ScrollTrigger); if (window.SplitText) G.registerPlugin(SplitText); ScrollTrigger.config({ ignoreMobileResize: true }); }
  if (!ZOOM) root.classList.add('nozoom');

  /* ---------- время по Москве ---------- */
  const msk = () => { const n = new Date(Date.now() + 3 * 3600e3); return { d: n.getUTCDay() || 7, m: n.getUTCHours() * 60 + n.getUTCMinutes() }; };
  const toMin = t => { const p = t.split(':'); return +p[0] * 60 + +p[1]; };
  const toT = m => pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  const endT = c => toT(toMin(c.t) + c.dur);
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11) ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? b : c;
  const placesTxt = n => n <= 0 ? 'мест нет' : n + ' ' + plural(n, 'место', 'места', 'мест');
  const placesCls = n => n <= 0 ? 'full' : n <= 2 ? 'few' : '';
  const slotLabel = c => DAYS[c.d] + ', ' + c.t + '-' + endT(c);

  /* ---------- уведомление ---------- */
  let toastT;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 3200); }

  /* ---------- плавная прокрутка ---------- */
  let lenis = null;
  if (window.Lenis && !RM) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    if (hasG) { lenis.on('scroll', ScrollTrigger.update); G.ticker.add(t => lenis.raf(t * 1000)); G.ticker.lagSmoothing(0); }
    else { const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  }
  const scrollY0 = () => lenis ? lenis.scroll : scrollY;
  function goTo(target, off) {
    const el = typeof target === 'string' ? $(target) : target; if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: off || 0, duration: 1.4 });
    else el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
  }
  let locks = 0;
  function lock(on) {
    locks = Math.max(0, locks + (on ? 1 : -1));
    const l = locks > 0;
    root.style.overflow = l ? 'hidden' : '';
    if (lenis) l ? lenis.stop() : lenis.start();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const el = $(id); if (!el) return;
    e.preventDefault();
    if (menu.classList.contains('open')) setMenu(false);
    if (a.hasAttribute('data-signup')) preselect(null); else goTo(el);
  });

  /* ---------- курсор ---------- */
  const cursor = $('#cursor');
  if (FINE && hasG) {
    const dot = $('.cursor-dot'), ring = $('.cursor-ring'), ct = $('#cursor-t');
    const dx = G.quickTo(dot, 'x', { duration: 0.08 }), dy = G.quickTo(dot, 'y', { duration: 0.08 });
    const rx = G.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = G.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    G.set(cursor, { opacity: 0 }); let shown = false;
    addEventListener('pointermove', e => {
      if (!shown) { shown = true; G.set([dot, ring], { x: e.clientX, y: e.clientY }); G.to(cursor, { opacity: 1, duration: 0.3 }); }
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    }, { passive: true });
    document.addEventListener('pointerover', e => {
      const l = e.target.closest('[data-cursor]'), h = e.target.closest('a, button, select, input, label');
      cursor.classList.toggle('is-label', !!l && !h);
      cursor.classList.toggle('is-hover', !!h);
      if (l) ct.textContent = l.dataset.cursor;
    });
    document.addEventListener('pointerleave', () => G.to(cursor, { opacity: 0, duration: 0.2 }));
    document.addEventListener('pointerenter', () => { if (shown) G.to(cursor, { opacity: 1, duration: 0.2 }); });
  }

  /* ---------- магнитные кнопки ---------- */
  function magnetic(scope) {
    if (!FINE || !hasG || RM) return;
    $$('[data-magnetic]', scope).forEach(el => {
      if (el._mag) return; el._mag = true;
      const xT = G.quickTo(el, 'x', { duration: 0.6, ease: 'power3' }), yT = G.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); xT((e.clientX - r.left - r.width / 2) * 0.25); yT((e.clientY - r.top - r.height / 2) * 0.35); });
      el.addEventListener('pointerleave', () => G.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, .4)' }));
    });
  }

  /* ---------- шапка и меню ---------- */
  const hdr = $('#hdr'), burger = $('#burger'), menu = $('#menu'), heroSec = $('.hero'), mbar = $('#mbar');
  let lastY = 0, heroP = 0, contactsIn = false;
  const heroBox = () => (heroSec.parentElement.classList.contains('pin-spacer') ? heroSec.parentElement : heroSec).getBoundingClientRect();
  function onScroll() {
    const y = scrollY0(), hb = heroBox(), past = hb.bottom <= hdr.offsetHeight + 1;
    hdr.classList.toggle('solid', past);
    hdr.classList.toggle('light', ZOOM && !past && heroP < 0.8);
    if (!menu.classList.contains('open')) hdr.classList.toggle('hide', past && y > lastY + 2 && hb.bottom < -200);
    if (y < lastY - 2) hdr.classList.remove('hide');
    lastY = y;
    mbar.classList.toggle('hide', !past || contactsIn);
  }
  if (lenis) lenis.on('scroll', onScroll); else addEventListener('scroll', onScroll, { passive: true });
  function setMenu(open) {
    menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); menu.setAttribute('aria-hidden', !open);
    $('.burger-t').textContent = open ? 'Закрыть' : 'Меню';
    document.body.classList.toggle('menu-open', open);
    hdr.classList.remove('hide');
    lock(open);
  }
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  addEventListener('resize', () => { if (innerWidth > 1024 && menu.classList.contains('open')) setMenu(false); });
  if ('IntersectionObserver' in window) {
    const links = {}; $$('.nav a').forEach(a => { links[a.getAttribute('href').slice(1)] = a; });
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && links[e.target.id]) { $$('.nav a').forEach(a => a.classList.remove('on')); links[e.target.id].classList.add('on'); }
    }), { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(id => { const s = document.getElementById(id); if (s) io.observe(s); });
    new IntersectionObserver(es => { contactsIn = es[0].isIntersecting; onScroll(); }, { threshold: 0.08 }).observe($('#contacts'));
  }

  /* ---------- открыто ли сейчас, что идёт в залах ---------- */
  function openState() {
    const t = msk(), c = t.d <= 5 ? 1320 : 1080, isOpen = t.m >= 600 && t.m < c;
    const s = $('#open-state');
    s.textContent = isOpen ? 'Сейчас открыто, до ' + toT(c) : (t.m < 600 ? 'Откроемся сегодня в 10:00' : 'Откроемся завтра в 10:00');
    s.classList.toggle('open', isOpen);
  }
  function liveWidget() {
    const t = msk(); let now = [], next = null;
    D.schedule.forEach(c => {
      if (c.d !== t.d) return;
      const s = toMin(c.t);
      if (t.m >= s && t.m < s + c.dur) now.push(c);
      else if (s > t.m && (!next || s < toMin(next.t))) next = c;
    });
    const b = $('#live-t'), dot = $('.ldot');
    if (now.length) { b.textContent = 'Сейчас в залах: ' + now.map(c => dirById[c.dir].short + ' ' + c.group).join(', '); dot.classList.add('on'); }
    else if (next) { b.textContent = 'Сегодня в ' + next.t + ': ' + dirById[next.dir].short + ', ' + next.group; dot.classList.remove('on'); }
    else {
      const nd = t.d % 7 + 1, f = D.schedule.filter(c => c.d === nd).sort((a, b2) => toMin(a.t) - toMin(b2.t))[0];
      b.textContent = f ? 'Завтра в ' + f.t + ': ' + dirById[f.dir].short + ', ' + f.group : 'Смотрите расписание'; dot.classList.remove('on');
    }
  }

  /* ---------- первый экран: кадры в такт 100 ударов в минуту ---------- */
  const frames = $$('.hf'), flash = $('.hf-flash'), dots = $$('.beat-dots i'), beatBtn = $('#beat-btn');
  let beat = 0, fi = 0, beatTimer = null, playing = !RM, heroVisible = true;
  const BEAT = 600;
  function cut() {
    const prev = frames[fi]; fi = (fi + 1) % frames.length; const cur = frames[fi];
    prev.classList.remove('on'); cur.classList.add('on');
    $('#hf-n').textContent = pad2(fi + 1); $('#hf-cap').textContent = cur.dataset.cap;
    if (hasG && !RM) { G.fromTo(flash, { opacity: 0.55 }, { opacity: 0, duration: 0.5, ease: 'power2.out' }); G.fromTo(cur, { scale: 1.08 }, { scale: 1, duration: 1.2, ease: 'expo.out' }); }
  }
  function tick() {
    const k = beat % 4;
    dots.forEach((d, i) => d.classList.toggle('on', i === k));
    if (k === 0 && beat > 0) cut();
    beat++;
  }
  function startBeat() {
    clearInterval(beatTimer); beatTimer = null;
    if (!playing || !heroVisible) return;
    root.style.setProperty('--swing', 'running');
    tick(); beatTimer = setInterval(tick, BEAT);
  }
  function stopBeat() { clearInterval(beatTimer); beatTimer = null; if (!playing) root.style.setProperty('--swing', 'paused'); }
  beatBtn.addEventListener('click', () => {
    playing = !playing;
    beatBtn.innerHTML = '<svg><use href="#i-' + (playing ? 'pause' : 'play') + '"/></svg>';
    beatBtn.setAttribute('aria-label', playing ? 'Остановить смену кадров' : 'Запустить смену кадров');
    playing ? startBeat() : stopBeat();
  });
  if (RM) { beatBtn.innerHTML = '<svg><use href="#i-play"/></svg>'; root.style.setProperty('--swing', 'paused'); }
  new IntersectionObserver(es => {
    heroVisible = es[0].isIntersecting;
    if (heroVisible) { if (playing && !beatTimer && heroStarted) startBeat(); } else { clearInterval(beatTimer); beatTimer = null; }
  }).observe(heroSec);

  /* ---------- первый экран: «влёт» в букву логотипа ---------- */
  const OX = 105.2, OY = 33; // точка внутри ножки буквы К
  const maskG = $('#hm-g'), maskSvg = $('#hero-mask'), cover = $('#hero-cover'), media = $('#frame');
  let M = null, heroStarted = false, contentShown = false, contentTl = null, heroST = null;
  function layoutMask() {
    const W = innerWidth, H = heroSec.offsetHeight || innerHeight, mob = W <= 720;
    let ww = Math.min(W * (mob ? 0.92 : 0.9), (H - (mob ? 300 : 280)) * 191 / 70);
    ww = Math.max(ww, W * 0.55);
    const s0 = ww / 191, wh = 70 * s0, cy = H * (mob ? 0.47 : 0.5);
    const left = (W - ww) / 2, top = cy - wh / 2;
    M = { W, H, s0, px: left + OX * s0, py: top + OY * s0, s1: Math.max(W / (2 * 8.2), H / (2 * 30)) * 1.15 };
  }
  function applyMask(p) {
    if (!M) return;
    const e = G.parseEase('power2.in')(p);
    const s = M.s0 * Math.pow(M.s1 / M.s0, e);
    const k = G.parseEase('power2.inOut')(clamp01(p * 1.25));
    const x = M.px + (M.W / 2 - M.px) * k, y = M.py + (M.H / 2 - M.py) * k;
    maskG.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') scale(' + s.toFixed(4) + ') translate(' + -OX + ' ' + -OY + ')');
    maskSvg.style.opacity = p > 0.82 ? Math.max(0, 1 - (p - 0.82) / 0.14) : 1;
    maskSvg.style.visibility = p >= 0.97 ? 'hidden' : '';
    cover.style.opacity = Math.max(0, 1 - p * 4.5);
    cover.style.visibility = p > 0.25 ? 'hidden' : '';
    media.style.transform = 'scale(' + (1.18 - 0.18 * p).toFixed(4) + ')';
  }
  function buildHero() {
    if (!ZOOM) return;
    contentTl = G.timeline({ paused: true, defaults: { ease: 'expo.out' } })
      .fromTo('.hh-l>span', { yPercent: 112 }, { yPercent: 0, duration: 1.2, stagger: 0.08 })
      .fromTo(['.hero-row', '.hero-live', '.hero-meta'], { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, stagger: 0.06 }, 0.15);
    layoutMask(); applyMask(0);
    G.set('#hm-clip rect', { attr: { y: 72, height: 0 } });
    heroST = ScrollTrigger.create({
      trigger: heroSec, start: 'top top', end: () => '+=' + Math.round(innerHeight * 1.3), pin: true, pinSpacing: true, invalidateOnRefresh: true,
      onRefresh: () => { layoutMask(); applyMask(heroP); },
      onUpdate: self => {
        heroP = self.progress; applyMask(heroP); onScroll();
        if (heroP > 0.78 && !contentShown) { contentShown = true; contentTl.play(); }
        else if (heroP < 0.5 && contentShown) { contentShown = false; contentTl.reverse(); }
      }
    });
    G.to('#hero-content', { yPercent: -10, opacity: 0.3, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'top 30%', scrub: true } });
  }
  function heroIn() {
    heroStarted = true;
    if (!ZOOM) { startBeat(); return; }
    G.timeline({ defaults: { ease: 'expo.out' } })
      .to('#hm-clip rect', { attr: { y: 0, height: 72 }, duration: 1.5, ease: 'expo.inOut' }, 0)
      .from('.hc-top > *', { y: 20, opacity: 0, stagger: 0.08, duration: 1 }, 0.5)
      .from('.hc-bottom > *', { y: 30, opacity: 0, stagger: 0.08, duration: 1 }, 0.65)
      .from('.hdr > *', { y: -20, opacity: 0, stagger: 0.06, duration: 1 }, 0.6)
      .add(startBeat, 0.9);
  }
  $('#frame').addEventListener('click', () => goTo('#directions'));

  /* ---------- заставка 5-6-7-8 ---------- */
  function intro() {
    const el = $('#intro');
    let seen = false; try { seen = !!sessionStorage.getItem('takt-intro'); sessionStorage.setItem('takt-intro', '1'); } catch (e) { }
    if (seen || !hasG || RM) { el.remove(); heroIn(); return; }
    lock(true);
    const nums = $$('.intro-count span'); G.set(nums, { y: 0, yPercent: 105 }); const tl = G.timeline({ onComplete: () => { el.remove(); lock(false); } });
    nums.forEach((n, i) => {
      tl.to(n, { yPercent: 0, duration: 0.22, ease: 'power3.out' }, i * 0.3);
      if (i < nums.length - 1) tl.to(n, { yPercent: -105, duration: 0.22, ease: 'power3.in' }, i * 0.3 + 0.24);
    });
    tl.to('.intro-bar i', { scaleX: 1, duration: 1.15, ease: 'none' }, 0)
      .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'expo.inOut' }, '+=0.12')
      .add(heroIn, '-=0.5');
  }

  /* ---------- заголовки по строкам ---------- */
  function splitHeads() {
    if (!hasG || RM || !window.SplitText) return;
    $$('.split').forEach(el => {
      SplitText.create(el, {
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit: self => G.from(self.lines, { yPercent: 110, duration: 1.15, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
      });
    });
  }

  /* ---------- о студии: слова проявляются при прокрутке ---------- */
  function manifesto() {
    const el = $('#mf-text');
    Array.from(el.childNodes).forEach(n => {
      if (n.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) frag.appendChild(document.createTextNode(' '));
        else { const s = document.createElement('span'); s.className = 'word'; s.textContent = w; frag.appendChild(s); }
      });
      n.replaceWith(frag);
    });
    if (!hasG || RM) return;
    G.fromTo($$('.word', el), { opacity: 0.12 }, { opacity: 1, stagger: 0.06, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 52%', scrub: true } });
    G.fromTo($$('.mf-img', el), { width: 0 }, { width: '1.9em', ease: 'none', stagger: 0.3, scrollTrigger: { trigger: el, start: 'top 75%', end: 'bottom 55%', scrub: true } });
  }
  function counters() {
    $$('.cnt').forEach(el => {
      const to = +el.dataset.to;
      if (!hasG || RM) { el.textContent = to; return; }
      const o = { v: 0 }; el.textContent = '0';
      G.to(o, { v: to, duration: 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.v); }, scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });
  }

  /* ---------- направления: колода карточек ---------- */
  const COLORS = ['c-bone', 'c-blue', 'c-ink', 'c-bone', 'c-blue', 'c-ink'];
  const stack = $('#stack');
  stack.innerHTML = D.dirs.map((d, i) => {
    const t = D.teachers[d.teacher], cnt = D.schedule.filter(c => c.dir === d.id).length, col = COLORS[i % COLORS.length];
    const primary = col === 'c-bone' ? 'btn-ink' : col === 'c-blue' ? 'btn-white' : 'btn-blue';
    return '<article class="card" style="--i:' + i + '"><div class="card-in ' + col + '">' +
      '<div class="card-txt"><div class="card-top"><span class="card-n">' + pad2(i + 1) + '<small>/' + pad2(D.dirs.length) + '</small></span><span class="card-lvl">' + esc(d.level) + '</span></div>' +
      '<h3 class="card-t split">' + esc(d.name) + '</h3><p class="card-p">' + esc(d.text) + '</p>' +
      '<dl class="card-meta"><div><dt>Возраст</dt><dd>' + d.ages.map(a => AGE_SHORT[a]).join(', ') + '</dd></div><div><dt>В неделю</dt><dd>' + cnt + ' ' + plural(cnt, 'занятие', 'занятия', 'занятий') + '</dd></div>' +
      '<div class="m-t"><dt>Ведёт</dt><dd><img src="' + t.img + '" alt="" loading="lazy">' + esc(t.name) + '</dd></div></dl>' +
      '<div class="card-acts"><button class="btn ' + primary + '" type="button" data-dir-open="' + d.id + '" data-magnetic>Расписание<svg><use href="#i-arrow"/></svg></button><button class="btn btn-line" type="button" data-dir-sign="' + d.id + '">Записаться</button></div></div>' +
      '<div class="card-media" data-cursor="Расписание" data-dir-open="' + d.id + '"><picture><source media="(max-width: 900px)" srcset="' + d.img.replace('/d-', '/h-') + '"><img src="' + d.img + '" alt="' + esc(d.name) + '" loading="lazy"></picture></div>' +
      '</div></article>';
  }).join('');
  stack.addEventListener('click', e => {
    const o = e.target.closest('[data-dir-open]'); if (o) return dirDrawer(o.dataset.dirOpen);
    const s = e.target.closest('[data-dir-sign]'); if (s) preselect(null, s.dataset.dirSign);
  });
  function stackMotion() {
    if (!hasG || RM) return;
    const cards = $$('.card', stack);
    cards.forEach((c, i) => {
      const img = $('.card-media img', c);
      G.fromTo(img, { scale: 1.22, yPercent: -3 }, { scale: 1.04, yPercent: 3, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
      if (i === cards.length - 1) return;
      G.to(c.firstElementChild, {
        scale: 0.9 + i * 0.012, '--dim': 0.5, ease: 'none',
        scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: () => 'top ' + (hdr.offsetHeight + 14 + (i + 1) * 10) + 'px', scrub: true, invalidateOnRefresh: true }
      });
    });
  }

  /* ---------- выезжающая панель ---------- */
  const drawer = $('#drawer'), drC = $('#drawer-c');
  let lastFocus = null;
  function openDrawer(html) {
    lastFocus = document.activeElement; drC.innerHTML = html; drawer.hidden = false; drawer.classList.remove('closing'); lock(true);
    $('.drawer-box', drawer).scrollTop = 0;
    setTimeout(() => $('.drawer-x', drawer).focus({ preventScroll: true }), 60);
  }
  function closeDrawer(cb) {
    if (drawer.hidden) return;
    drawer.classList.add('closing');
    setTimeout(() => { drawer.hidden = true; drawer.classList.remove('closing'); lock(false); if (lastFocus) lastFocus.focus({ preventScroll: true }); if (cb) cb(); }, RM ? 0 : 400);
  }
  drawer.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return closeDrawer();
    const s = e.target.closest('[data-slot]'), p = e.target.closest('[data-pick-dir]'), td = e.target.closest('[data-tdir]');
    if (s && !s.disabled) closeDrawer(() => preselect(+s.dataset.slot));
    else if (p) closeDrawer(() => preselect(null, p.dataset.pickDir));
    else if (td) closeDrawer(() => showDirSchedule(td.dataset.tdir));
  });
  function slotList(list) {
    return '<div class="dr-list">' + list.map(c => {
      const i = D.schedule.indexOf(c);
      return '<button type="button" data-slot="' + i + '"' + (c.places <= 0 ? ' disabled' : '') + '><time>' + DSHORT[c.d] + ' ' + c.t + '</time><span>' + esc(c.group) + '<small>' + D.halls[c.hall] + '</small></span><em>' + placesTxt(c.places) + '</em></button>';
    }).join('') + '</div>';
  }
  function dirDrawer(id) {
    const d = dirById[id], t = D.teachers[d.teacher];
    const slots = D.schedule.filter(c => c.dir === id).sort((a, b) => a.d - b.d || toMin(a.t) - toMin(b.t));
    openDrawer('<img class="dr-img" src="' + d.img.replace('/d-', '/h-') + '" alt="">' +
      '<p class="dr-tag">' + esc(d.ages.map(a => D.ages[a]).join(' · ')) + '</p><h3 class="dr-t" id="dr-t">' + esc(d.name) + '</h3><p class="dr-txt">' + esc(d.text) + '</p>' +
      '<div class="dr-tch"><img src="' + t.img + '" alt=""><div><b>' + esc(t.name) + '</b><small>' + esc(t.exp) + '</small></div></div>' +
      '<p class="dr-sub">Выберите занятие для пробного</p>' + slotList(slots) +
      '<button class="btn btn-blue btn-wide" type="button" data-pick-dir="' + id + '">Записаться без выбора времени<svg><use href="#i-arrow"/></svg></button>');
  }
  function classDrawer(i) {
    const c = D.schedule[i], d = dirById[c.dir], t = D.teachers[d.teacher];
    openDrawer('<img class="dr-img" src="' + d.img.replace('/d-', '/h-') + '" alt="">' +
      '<p class="dr-tag">' + D.ages[c.age] + '</p><h3 class="dr-t" id="dr-t">' + esc(d.name) + '</h3><p class="dr-when">' + slotLabel(c) + '</p>' + (c.note ? '<p class="dr-txt" style="margin-top:6px">' + esc(c.note) + '</p>' : '') +
      '<div class="dr-rows"><div><span>Группа</span><b>' + esc(c.group) + '</b></div><div><span>Зал</span><b>' + D.halls[c.hall] + '</b></div><div><span>Длительность</span><b>' + c.dur + ' минут</b></div><div><span>Свободно</span><b>' + placesTxt(c.places) + '</b></div></div>' +
      '<div class="dr-tch"><img src="' + t.img + '" alt=""><div><b>' + esc(t.name) + '</b><small>' + esc(t.exp) + '</small></div></div>' +
      (c.places <= 0 ? '<p class="dr-full">Группа заполнена. Оставьте заявку: позовём, как только освободится место, или предложим другое время.</p>' : '') +
      '<button class="btn btn-blue btn-wide" type="button" data-slot="' + i + '">' + (c.places <= 0 ? 'Встать в лист ожидания' : 'Записаться на это занятие') + '<svg><use href="#i-arrow"/></svg></button>');
    if (c.places <= 0) $('[data-slot]', drC).disabled = false;
  }
  function teacherDrawer(k) {
    const t = D.teachers[k];
    openDrawer('<img class="dr-img tall" src="' + t.img + '" alt="">' +
      '<p class="dr-tag">' + esc(t.exp) + '</p><h3 class="dr-t" id="dr-t">' + esc(t.name) + '</h3><p class="dr-quote">«' + esc(t.quote) + '»</p>' +
      '<ul class="dr-facts">' + [t.role].concat(t.facts).map(f => '<li>' + esc(f) + '</li>').join('') + '</ul>' +
      '<div class="dr-btns">' + (t.dirs || []).map(d => '<button class="btn btn-line" type="button" data-tdir="' + d + '">Расписание: ' + esc(dirById[d].name) + '</button>').join('') +
      '<button class="btn btn-blue" type="button" data-pick-dir="' + (t.dirs || [''])[0] + '">Записаться на пробное<svg><use href="#i-arrow"/></svg></button></div>');
  }

  /* ---------- расписание ---------- */
  const fDir = $('#f-dir'), fAge = $('#f-age'), fHall = $('#f-hall'), week = $('#week'), tabs = $('#day-tabs');
  D.dirs.forEach(d => fDir.insertAdjacentHTML('beforeend', '<option value="' + d.id + '">' + esc(d.name) + '</option>'));
  Object.keys(D.halls).forEach(h => fHall.insertAdjacentHTML('beforeend', '<option value="' + h + '">' + D.halls[h] + '</option>'));
  let curDay = msk().d;
  function renderSchedule() {
    const t = msk(), f = { dir: fDir.value, age: fAge.value, hall: fHall.value };
    let total = 0, html = '', th = '';
    $('#f-reset').hidden = f.dir === 'all' && f.age === 'all' && f.hall === 'all';
    for (let d = 1; d <= 7; d++) {
      const list = D.schedule.map((c, i) => ({ c, i })).filter(({ c }) => c.d === d && (f.dir === 'all' || c.dir === f.dir) && (f.age === 'all' || c.age === f.age) && (f.hall === 'all' || c.hall === f.hall)).sort((a, b) => toMin(a.c.t) - toMin(b.c.t));
      total += list.length;
      const sub = d === t.d ? 'сегодня' : list.length + ' зан.';
      html += '<div class="day' + (d === t.d ? ' today' : '') + (d === curDay ? ' show' : '') + '"><div class="day-h"><b>' + DSHORT[d] + '</b><span>' + sub + '</span></div>' +
        (list.length ? list.map(({ c, i }) => {
          const dd = dirById[c.dir], s = toMin(c.t); let st = '';
          if (d === t.d) { if (t.m >= s && t.m < s + c.dur) st = ' now'; else if (t.m >= s + c.dur) st = ' past'; }
          return '<button class="cls' + st + '" type="button" data-cls="' + i + '"><time>' + c.t + '</time><b>' + esc(dd.short) + '</b><small>' + esc(c.group) + ' · ' + D.halls[c.hall].split(' · ')[0] + '</small><span class="pl ' + placesCls(c.places) + '">' + placesTxt(c.places) + '</span></button>';
        }).join('') : '<p class="day-empty">Нет занятий</p>') + '</div>';
      th += '<button type="button" role="tab" aria-selected="' + (d === curDay) + '" class="' + (d === curDay ? 'on' : '') + '" data-day="' + d + '">' + DSHORT[d] + '<small>' + sub + '</small></button>';
    }
    week.innerHTML = html; tabs.innerHTML = th;
    $('#sch-empty').hidden = total > 0; week.hidden = total === 0;
    if (hasG) ScrollTrigger.refresh();
  }
  function showDirSchedule(dir) { fDir.value = dir; fAge.value = 'all'; fHall.value = 'all'; renderSchedule(); goTo('#schedule'); }
  [fDir, fAge, fHall].forEach(s => s.addEventListener('change', renderSchedule));
  $('#f-reset').addEventListener('click', () => { fDir.value = fAge.value = fHall.value = 'all'; renderSchedule(); });
  tabs.addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) { curDay = +b.dataset.day; renderSchedule(); } });
  week.addEventListener('click', e => { const b = e.target.closest('[data-cls]'); if (b) classDrawer(+b.dataset.cls); });

  /* ---------- подбор направления ---------- */
  const Q = [
    { k: 'age', t: 'Кто будет заниматься?', o: [['kids4', 'q-kid', 'Ребёнок 4-6 лет'], ['kids7', 'q-bag', 'Ребёнок 7-11 лет'], ['teens', 'q-head', 'Подросток 12-16'], ['adults', 'q-cup', 'Взрослый']] },
    { k: 'vibe', t: 'Что хочется от танца?', o: [['energy', 'q-bolt', 'Драйв и энергию', 'ритмично, под современную музыку'], ['plastic', 'q-wave', 'Пластику и свободу', 'мягко, плавно, снять стресс'], ['tricks', 'q-flip', 'Трюки и силу', 'вращения, фризы, батлы'], ['feminine', 'q-heel', 'Женственность', 'уверенность, походка, подача']] },
    { k: 'exp', t: 'Есть опыт танцев?', o: [['zero', 'q-sprout', 'Никогда не занимался'], ['some', 'q-shoe', 'Немного, давно'], ['pro', 'q-flame', 'Занимаюсь сейчас']] },
    { k: 'time', t: 'Когда удобно приходить?', o: [['day', 'q-sun', 'Днём, до 17:00'], ['eve', 'q-moon', 'Вечером в будни'], ['wknd', 'q-cal', 'В выходные'], ['any', 'q-any', 'Без разницы']] }
  ];
  let ans = {}, step = 0;
  const card = $('#quiz-card');
  function swap(html) {
    if (!hasG || RM) { card.innerHTML = html; return; }
    G.to(card.children, {
      y: -14, opacity: 0, duration: 0.22, stagger: 0.02, ease: 'power2.in', onComplete: () => {
        card.innerHTML = html;
        G.from(card.querySelectorAll('.q-num, .q-t, .q-opt, .q-res > *, .q-acts, .q-alt, .q-back'), { y: 22, opacity: 0, duration: 0.7, stagger: 0.045, ease: 'expo.out' });
      }
    });
  }
  function quizStep(first) {
    $$('#quiz-steps i').forEach((i, n) => i.classList.toggle('on', n <= step));
    if (step >= Q.length) return quizResult();
    const q = Q[step];
    const html = '<p class="q-num">Вопрос ' + (step + 1) + ' из ' + Q.length + '</p><h3 class="q-t">' + q.t + '</h3><div class="q-opts">' +
      q.o.map(o => '<button class="q-opt" type="button" data-v="' + o[0] + '"><svg aria-hidden="true"><use href="#' + o[1] + '"/></svg><b>' + o[2] + (o[3] ? '<small>' + o[3] + '</small>' : '') + '</b></button>').join('') +
      '</div>' + (step ? '<button class="q-back" type="button">← Назад</button>' : '');
    first ? (card.innerHTML = html) : swap(html);
  }
  const timeOk = (c, tm) => { const s = toMin(c.t); if (tm === 'day') return c.d <= 5 && s < 1020; if (tm === 'eve') return c.d <= 5 && s >= 1020; if (tm === 'wknd') return c.d >= 6; return true; };
  function nearest(list) {
    const t = msk();
    const dist = c => { let v = ((c.d - t.d + 7) % 7) * 1440 + toMin(c.t) - t.m; if (v < 0) v += 7 * 1440; return v; };
    return list.slice().sort((a, b) => dist(a) - dist(b))[0];
  }
  function quizResult() {
    const score = d => d.vibe[0] === ans.vibe ? 3 : d.vibe.indexOf(ans.vibe) >= 0 ? 2 : 0;
    const cands = D.dirs.filter(d => d.ages.indexOf(ans.age) >= 0).sort((a, b) => score(b) - score(a));
    const best = cands[0], alt = cands[1];
    const slots = D.schedule.filter(c => c.dir === best.id && c.age === ans.age && c.places > 0);
    const fit = slots.filter(c => timeOk(c, ans.time));
    const slot = nearest(fit.length ? fit : slots);
    const why = { energy: 'Вы хотите драйва', plastic: 'Вам важна пластика', tricks: 'Вам интересны трюки', feminine: 'Вы хотите раскрыть женственность' }[ans.vibe];
    const lvl = ans.exp === 'pro' ? 'На пробном педагог проверит уровень и подберёт группу посильнее.' : 'Начинать можно с нуля: первые занятия посвящены базе.';
    const mism = best.vibe.indexOf(ans.vibe) < 0 ? ' В этом возрасте ближе всего к Вашему запросу именно оно.' : '';
    swap('<p class="q-num">Ваш результат</p><div class="q-res"><img src="' + best.img + '" alt=""><div><span class="q-tag">' + D.ages[ans.age] + '</span><h3>' + esc(best.name) + '</h3>' +
      '<p>' + why + ', поэтому советуем это направление.' + mism + ' ' + lvl + '</p>' +
      (slot ? '<div class="q-slot">Ближайшее подходящее занятие<b>' + slotLabel(slot) + '</b>' + esc(slot.group) + ' · ' + D.halls[slot.hall] + ' · ' + placesTxt(slot.places) + (fit.length ? '' : '<br><small>В выбранное время групп нет, показали ближайшее.</small>') + '</div>' : '') +
      '</div></div><div class="q-acts">' + (slot ? '<button class="btn btn-blue" type="button" data-q-slot="' + D.schedule.indexOf(slot) + '">Записаться на это занятие<svg><use href="#i-arrow"/></svg></button>' : '<button class="btn btn-blue" type="button" data-q-dir="' + best.id + '">Оставить заявку</button>') +
      '<button class="btn btn-line" type="button" data-q-restart>Пройти заново</button></div>' +
      (alt ? '<p class="q-alt">Ещё может понравиться: <button type="button" data-q-more="' + alt.id + '">' + esc(alt.name) + '</button></p>' : ''));
  }
  card.addEventListener('click', e => {
    const o = e.target.closest('.q-opt');
    if (o) { ans[Q[step].k] = o.dataset.v; step++; quizStep(); return; }
    if (e.target.closest('.q-back')) { step--; quizStep(); return; }
    if (e.target.closest('[data-q-restart]')) { ans = {}; step = 0; quizStep(); return; }
    const s = e.target.closest('[data-q-slot]'); if (s) return preselect(+s.dataset.qSlot);
    const d = e.target.closest('[data-q-dir]'); if (d) return preselect(null, d.dataset.qDir);
    const m = e.target.closest('[data-q-more]'); if (m) dirDrawer(m.dataset.qMore);
  });

  /* ---------- педагоги ---------- */
  const tmGrid = $('#tm-grid');
  tmGrid.innerHTML = Object.keys(D.teachers).map(k => {
    const t = D.teachers[k];
    return '<button class="tm" type="button" data-t="' + k + '" data-cursor="Подробнее"><div class="tm-ph"><img src="' + t.img + '" alt="' + esc(t.name) + '" loading="lazy"><span class="tm-go"><svg><use href="#i-arrow-ne"/></svg></span><span class="tm-q">«' + esc(t.quote) + '»</span></div>' +
      '<div class="tm-cap"><b>' + esc(t.name) + '</b><span>' + esc(t.role) + '</span><em>' + esc(t.exp) + '</em></div></button>';
  }).join('');
  tmGrid.addEventListener('click', e => { const b = e.target.closest('.tm'); if (b) teacherDrawer(b.dataset.t); });

  /* ---------- цены ---------- */
  const PLAN = {
    single: { n: 'Разовое', f: ['Одно занятие в любой группе', 'Без абонемента и сроков'] },
    4: { n: '4 занятия', f: ['1 раз в неделю', 'Действует 30 дней', 'Заморозка до 14 дней'] },
    8: { n: '8 занятий', hot: true, f: ['2 раза в неделю', 'Действует 30 дней', 'Отработка пропусков в других группах'] },
    12: { n: '12 занятий', f: ['3 раза в неделю', 'Можно чередовать направления', 'Заморозка до 14 дней'] },
    unl: { n: 'Безлимит', f: ['Любые группы своего уровня', 'Все направления', 'Действует 30 дней'] }
  };
  let aud = 'kids';
  const plans = $('#plans');
  function renderPlans(anim) {
    const P = D.prices[aud], keys = ['single', '4', '8', '12'].concat(P.unl ? ['unl'] : []);
    plans.style.setProperty('--n', keys.length);
    plans.innerHTML = keys.map(k => {
      const p = PLAN[k], price = P[k];
      const one = k === 'single' ? 'за одно занятие' : k === 'unl' ? 'от ' + fmt(Math.round(price / 20)) + ' ₽ за занятие' : fmt(Math.round(price / +k)) + ' ₽ за занятие';
      return '<article class="plan' + (p.hot ? ' hot' : '') + '">' + (p.hot ? '<span class="plan-badge">Чаще всего берут</span>' : '') +
        '<p class="plan-n">' + p.n + '</p><p class="plan-p">' + fmt(price) + '<small>₽</small></p><p class="plan-one">' + one + '</p>' +
        '<ul>' + p.f.map(f => '<li><svg><use href="#i-check"/></svg>' + f + '</li>').join('') + '</ul>' +
        '<button class="btn ' + (p.hot ? 'btn-blue' : 'btn-line') + '" type="button" data-plan="' + k + '">Выбрать</button></article>';
    }).join('');
    if (anim && hasG && !RM) G.from($$('.plan', plans), { y: 30, opacity: 0, duration: 0.8, stagger: 0.06, ease: 'expo.out', clearProps: 'transform,opacity' });
  }
  $$('[data-aud]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.aud === aud) return;
    aud = b.dataset.aud; $$('[data-aud]').forEach(x => x.classList.toggle('on', x === b)); renderPlans(true);
  }));
  plans.addEventListener('click', e => {
    const b = e.target.closest('[data-plan]'); if (!b) return;
    const k = b.dataset.plan, price = D.prices[aud][k];
    preselect(null, null, { text: 'Абонемент «' + PLAN[k].n + '», ' + fmt(price) + ' ₽', who: aud === 'adults' ? 'adult' : 'child' });
  });

  /* ---------- концерт ---------- */
  const evT = new Date(D.event).getTime();
  function countdown() {
    const s = Math.max(0, Math.floor((evT - Date.now()) / 1000));
    $('#cd-d').textContent = pad2(Math.floor(s / 86400)); $('#cd-h').textContent = pad2(Math.floor(s % 86400 / 3600));
    $('#cd-m').textContent = pad2(Math.floor(s % 3600 / 60)); $('#cd-s').textContent = pad2(s % 60);
  }
  $('#ics').addEventListener('click', () => {
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TAKT//RU', 'BEGIN:VEVENT', 'UID:takt-zima-2026@takt', 'DTSTAMP:20261201T000000Z', 'DTSTART:20261227T140000Z', 'DTEND:20261227T163000Z',
      'SUMMARY:Отчётный концерт «Такт. Зима»', 'LOCATION:ДК «Северный»\\, Вологда', 'DESCRIPTION:Выступают все группы школы танца ТАКТ. Вход свободный.', 'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:Концерт ТАКТ', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'takt-zima.ics'; document.body.appendChild(a); a.click(); a.remove();
    toast('Откройте файл, и концерт появится в календаре');
  });

  /* ---------- галерея: лента с инерцией ---------- */
  const strip = $('#gal-strip'), gTrack = $('#gal-track');
  gTrack.innerHTML = D.gallery.map((g, i) => '<figure class="g-it ' + g.w + '" data-g="' + i + '"><img src="' + g.src + '" alt="' + esc(g.cap) + '" loading="lazy" draggable="false"><figcaption>' + esc(g.cap) + '</figcaption></figure>').join('');
  let gx = 0, gt = 0, gScroll = 0, gMin = 0, drag = false, sx = 0, st0 = 0, lx = 0, lt = 0, vx = 0, moved = 0;
  const gBounds = () => { gMin = Math.min(0, strip.clientWidth - gTrack.scrollWidth); };
  gBounds(); addEventListener('resize', gBounds); addEventListener('load', gBounds);
  const clampG = v => Math.max(gMin, Math.min(0, v));
  strip.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; drag = true; moved = 0; sx = lx = e.clientX; st0 = gt; lt = performance.now(); vx = 0; strip.classList.add('drag'); });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dxx = e.clientX - sx; moved = Math.max(moved, Math.abs(dxx));
    let v = st0 + dxx; if (v > 0) v *= 0.35; if (v < gMin) v = gMin + (v - gMin) * 0.35; gt = v;
    const now = performance.now(); vx = (e.clientX - lx) / Math.max(1, now - lt) * 16; lx = e.clientX; lt = now;
  }, { passive: true });
  addEventListener('pointerup', () => { if (!drag) return; drag = false; strip.classList.remove('drag'); gt = clampG(gt + vx * 18); });
  addEventListener('pointercancel', () => { drag = false; strip.classList.remove('drag'); });
  strip.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); gt = clampG(gt - e.deltaX); } }, { passive: false });
  strip.addEventListener('click', e => { if (moved > 6) return; const f = e.target.closest('[data-g]'); if (f) openLb(+f.dataset.g); });
  function gLoop() {
    if (!drag) gt = clampG(gt);
    const target = Math.max(gMin, Math.min(0, gt + gScroll));
    gx += (target - gx) * 0.12;
    gTrack.style.transform = 'translate3d(' + gx.toFixed(2) + 'px,0,0)';
  }
  if (hasG) {
    G.ticker.add(gLoop);
    ScrollTrigger.create({ trigger: '.gal', start: 'top bottom', end: 'bottom top', onUpdate: s => { gScroll = -s.progress * Math.min(320, -gMin * 0.35); } });
  } else { (function raf() { gLoop(); requestAnimationFrame(raf); })(); }

  /* ---------- просмотр фото ---------- */
  const lb = $('#lb'); let gi = 0;
  function lbShow(i) { gi = (i + D.gallery.length) % D.gallery.length; const g = D.gallery[gi]; $('#lb-img').src = g.src; $('#lb-img').alt = g.cap; $('#lb-cap').textContent = g.cap + ' · ' + (gi + 1) + ' / ' + D.gallery.length; }
  function openLb(i) { lbShow(i); lb.hidden = false; lock(true); $('.lb-x').focus({ preventScroll: true }); }
  function closeLb() { lb.hidden = true; lock(false); }
  lb.addEventListener('click', e => { if (e.target.closest('.lb-p')) lbShow(gi - 1); else if (e.target.closest('.lb-n')) lbShow(gi + 1); else if (e.target === lb || e.target.closest('[data-close]')) closeLb(); });
  let tx0 = null;
  lb.addEventListener('touchstart', e => { tx0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (tx0 === null) return; const d = e.changedTouches[0].clientX - tx0; if (Math.abs(d) > 50) lbShow(gi + (d < 0 ? 1 : -1)); tx0 = null; });
  document.addEventListener('keydown', e => {
    if (!lb.hidden) { if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowLeft') lbShow(gi - 1); if (e.key === 'ArrowRight') lbShow(gi + 1); }
    else if (!drawer.hidden && e.key === 'Escape') closeDrawer();
    else if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false);
  });

  /* ---------- вопросы ---------- */
  $('#faq').innerHTML = D.faq.map((q, i) => '<div class="qa"><button type="button" aria-expanded="false" aria-controls="qa' + i + '">' + esc(q[0]) + '<i aria-hidden="true"></i></button><div class="qa-a" id="qa' + i + '"><div><p>' + esc(q[1]) + '</p></div></div></div>').join('');
  $('#faq').addEventListener('click', e => {
    const b = e.target.closest('.qa > button'); if (!b) return;
    const q = b.parentNode, o = !q.classList.contains('open');
    q.classList.toggle('open', o); b.setAttribute('aria-expanded', o);
    setTimeout(() => hasG && ScrollTrigger.refresh(), 600);
  });

  /* ---------- отзывы ---------- */
  const stage = $('#rv-stage'); let ri = 0, rvTw = null;
  $('#rv-all').textContent = pad2(D.reviews.length);
  stage.innerHTML = D.reviews.map((r, i) => '<article class="rv"' + (i ? ' hidden' : '') + '><p class="rv-q">' + esc(r.text) + '</p><div class="rv-a"><span class="rv-av">' + esc(r.name[0]) + '</span><div><b>' + esc(r.name) + '</b><small>' + esc(r.who) + '</small></div><span class="rv-src">' + esc(r.src) + '</span></div></article>').join('');
  const rvs = $$('.rv', stage);
  function rvFit() {
    const h = Math.max.apply(null, rvs.map(r => { const hid = r.hidden; r.hidden = false; const v = r.offsetHeight; r.hidden = hid; return v; }));
    stage.style.height = h + 'px';
  }
  function rvGo(i) {
    const prev = rvs[ri]; ri = (i + rvs.length) % rvs.length; const cur = rvs[ri];
    $('#rv-i').textContent = pad2(ri + 1);
    if (prev !== cur) {
      if (hasG && !RM) {
        G.to(prev, { opacity: 0, y: -24, duration: 0.4, ease: 'power2.in', onComplete: () => { prev.hidden = true; G.set(prev, { clearProps: 'opacity,transform' }); } });
        cur.hidden = false; G.fromTo(cur, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.9, delay: 0.3, ease: 'expo.out' });
      } else { prev.hidden = true; cur.hidden = false; }
    }
    rvAuto();
  }
  function rvAuto() {
    if (!hasG || RM) return;
    if (rvTw) rvTw.kill();
    rvTw = G.fromTo('#rv-bar', { scaleX: 0 }, { scaleX: 1, duration: 8, ease: 'none', onComplete: () => rvGo(ri + 1) });
  }
  $('#rv-prev').addEventListener('click', () => rvGo(ri - 1));
  $('#rv-next').addEventListener('click', () => rvGo(ri + 1));
  stage.addEventListener('pointerenter', () => rvTw && rvTw.pause());
  stage.addEventListener('pointerleave', () => rvTw && rvTw.resume());
  let rx0 = null;
  stage.addEventListener('touchstart', e => { rx0 = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => { if (rx0 === null) return; const d = e.changedTouches[0].clientX - rx0; if (Math.abs(d) > 40) rvGo(ri + (d < 0 ? 1 : -1)); rx0 = null; });
  addEventListener('resize', rvFit);

  /* ---------- форма ---------- */
  const form = $('#signup'), formDir = $('#form-dir'); let sel = null, who = 'child';
  D.dirs.forEach(d => formDir.insertAdjacentHTML('beforeend', '<option value="' + d.id + '">' + esc(d.name) + '</option>'));
  function setWho(w) { who = w; $$('#who button').forEach(b => b.classList.toggle('on', b.dataset.who === w)); $('#age-fld').hidden = w !== 'child'; }
  function preselect(i, dir, plan) {
    sel = (i === null || i === undefined) ? null : D.schedule[i];
    const box = $('#form-sel');
    if (box) {
      if (sel) {
        formDir.value = sel.dir;
        box.innerHTML = '<span>Вы выбрали: <b>' + esc(dirById[sel.dir].name) + '</b>, ' + slotLabel(sel) + ', ' + esc(sel.group) + '</span><button type="button" aria-label="Убрать выбор"><svg><use href="#i-close"/></svg></button>';
        box.hidden = false; setWho(sel.age === 'adults' ? 'adult' : 'child');
      } else if (plan) {
        box.innerHTML = '<span>Вы выбрали: <b>' + esc(plan.text) + '</b>. Начнём с бесплатного пробного.</span><button type="button" aria-label="Убрать выбор"><svg><use href="#i-close"/></svg></button>';
        box.hidden = false; setWho(plan.who); form.elements.comment.value = plan.text;
      } else { box.hidden = true; if (dir) formDir.value = dir; }
    }
    goTo('#contacts', -10);
    setTimeout(() => { const n = form.elements.name; if (n && FINE) n.focus({ preventScroll: true }); }, 1400);
  }
  $('#form-sel').addEventListener('click', function (e) { if (e.target.closest('button')) { sel = null; this.hidden = true; } });
  $$('#who button').forEach(b => b.addEventListener('click', () => setWho(b.dataset.who)));
  const ph = form.elements.phone;
  ph.addEventListener('input', () => {
    let d = ph.value.replace(/\D/g, '');
    if (d[0] === '8') d = '7' + d.slice(1); if (d && d[0] !== '7') d = '7' + d;
    if (d.length === 2 && (d[1] === '8' || d[1] === '7')) d = '7';
    if (d.length > 11 && (d[1] === '8' || d[1] === '7')) d = '7' + d.slice(2);
    d = d.slice(0, 11);
    let r = d ? '+7' : '';
    if (d.length > 1) r += ' (' + d.slice(1, 4); if (d.length >= 4) r += ') ' + d.slice(4, 7);
    if (d.length >= 7) r += '-' + d.slice(7, 9); if (d.length >= 9) r += '-' + d.slice(9, 11);
    ph.value = r;
  });
  ph.addEventListener('focus', () => { if (!ph.value) ph.value = '+7 ('; });
  ph.addEventListener('blur', () => { if (ph.value.replace(/\D/g, '').length <= 1) ph.value = ''; });
  function setErr(el, msg) {
    const f = el.closest('.fld') || el.closest('.check'); if (!f) return;
    f.classList.toggle('err', !!msg);
    const m = $('.msg', f); if (m) m.remove();
    if (msg && f.classList.contains('fld')) f.insertAdjacentHTML('beforeend', '<em class="msg">' + msg + '</em>');
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const el = form.elements; let ok = true, first = null;
    const chk = (c, node, msg) => { setErr(node, c ? '' : msg); if (!c) { ok = false; first = first || node; } };
    chk(el.name.value.trim().length >= 2, el.name, 'Введите имя');
    chk(el.phone.value.replace(/\D/g, '').length === 11, el.phone, '11 цифр');
    if (who === 'child') { const a = +el.age.value; chk(a >= 4 && a <= 17, el.age, 'от 4 до 17'); } else setErr(el.age, '');
    chk(el.agree.checked, el.agree, ' ');
    if (!ok) { first.focus(); toast('Проверьте выделенные поля'); if (hasG) G.fromTo(form, { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1,.3)' }); return; }
    const data = { name: el.name.value.trim(), phone: el.phone.value, who, age: el.age.value, dir: el.dir.value, comment: el.comment.value, slot: sel ? slotLabel(sel) : '', at: new Date().toISOString() };
    try { const all = JSON.parse(localStorage.getItem('takt-leads') || '[]'); all.push(data); localStorage.setItem('takt-leads', JSON.stringify(all)); } catch (er) { }
    const dn = data.dir ? dirById[data.dir].name : 'подберём направление вместе';
    form.innerHTML = '<div class="form-ok"><span class="ok-mark"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><h3>Заявка принята</h3>' +
      '<p>' + esc(data.name) + ', спасибо! Администратор перезвонит на ' + esc(data.phone) + ' в течение 15 минут в рабочее время.</p>' +
      '<p>' + (data.slot ? 'Занятие: ' + esc(dirById[sel.dir].name) + ', ' + data.slot + '.' : 'Направление: ' + esc(dn) + '.') + ' Возьмите удобную одежду, сменную обувь и воду.</p>' +
      '<p style="font-size:13px">Если удобнее написать, мы есть в <a href="https://t.me/takt_dance35" target="_blank" rel="noopener" style="text-decoration:underline">Telegram</a> и <a href="https://vk.com/takt_dance35" target="_blank" rel="noopener" style="text-decoration:underline">ВКонтакте</a>.</p>' +
      '<button class="btn btn-line" type="button" onclick="location.reload()">Отправить ещё одну</button></div>';
    if (hasG && !RM) G.from('.form-ok > *', { y: 26, opacity: 0, stagger: 0.07, duration: 0.9, ease: 'expo.out' });
    goTo(form, -(hdr.offsetHeight + 20));
    toast('Заявка отправлена');
  });
  $$('input, select', form).forEach(i => { i.addEventListener('input', () => setErr(i, '')); i.addEventListener('change', () => setErr(i, '')); });

  /* ---------- появление блоков ---------- */
  function reveals() {
    if (!hasG || RM) return;
    const items = $$('.facts li, .founder, .trial-bar, .plans-note li, .sch-bar, .week, .day-tabs, .tm, .qa, .steps li, .ct-list li, .ct-soc, .map, .form, .rv-nav, .ev-row > *, .quiz-card, .ftr-top > *, .st-it, .st-list li');
    G.set(items, { y: 50, opacity: 0 });
    ScrollTrigger.batch(items, { start: 'top 92%', once: true, onEnter: b => G.to(b, { y: 0, opacity: 1, duration: 1.1, stagger: 0.07, ease: 'expo.out', overwrite: true, clearProps: 'transform,opacity' }) });
    $$('.st-it img').forEach(img => G.fromTo(img, { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: img.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } }));
    G.fromTo('#ev-media img', { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.event', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    G.fromTo('.ftr-word svg', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.ftr-word', start: 'top 95%', once: true } });
  }

  /* ---------- запуск ---------- */
  buildHero();
  renderSchedule(); quizStep(true); renderPlans(false); openState(); liveWidget(); countdown(); manifesto(); magnetic(document);
  setInterval(countdown, 1000);
  setInterval(() => { openState(); liveWidget(); renderSchedule(); }, 60000);
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(() => {
    rvFit(); splitHeads(); counters(); stackMotion(); reveals(); rvAuto();
    intro();
    if (hasG) ScrollTrigger.refresh();
    onScroll();
  });
  addEventListener('load', () => { rvFit(); gBounds(); if (hasG) ScrollTrigger.refresh(); });
  if (hasG && 'ResizeObserver' in window) {
    let lastH = 0, rT;
    new ResizeObserver(() => {
      const h = document.body.scrollHeight;
      if (Math.abs(h - lastH) < 2) return;
      lastH = h; clearTimeout(rT); rT = setTimeout(() => ScrollTrigger.refresh(), 250);
    }).observe(document.body);
  }
})();
