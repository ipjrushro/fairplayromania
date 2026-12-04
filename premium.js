/* GoldLegacy PREMIUM layer — efecte vizuale comune (nu modifică nicio funcție a site-ului) */
(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const FINE = matchMedia('(pointer:fine)').matches;
  const $ = (s, r = document) => [...r.querySelectorAll(s)];
  const ADMIN = document.body.classList.contains('admin-body');
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- pointer global + parallax ---------- */
  const tilts = new Map();
  let tx = 0, ty = 0, px = 0, py = 0, mx = -999, my = -999;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; mx = e.clientX; my = e.clientY; }, { passive: true });
  const PAR = '.shop-hero-panel,.staff-hero-art,.media-hero-art,.hero-visual,.hero-emblem,.hero-orbit,.shop-panel-orbit';
  let parEls = [];

  const glow = document.querySelector('.cursor-glow') ? null : Object.assign(document.createElement('div'), { className: 'fx-cursor' });
  if (glow && FINE && !RM) document.body.append(glow);
  const bar = document.querySelector('.progress') ? null : Object.assign(document.createElement('div'), { className: 'fx-progress' });
  if (bar) document.body.append(bar);
  if (!RM) document.body.append(Object.assign(document.createElement('div'), { className: 'fx-noise' }));
  addEventListener('scroll', () => {
    if (!bar) return;
    const h = document.documentElement;
    bar.style.transform = `scaleX(${Math.min(1, scrollY / ((h.scrollHeight - innerHeight) || 1))})`;
  }, { passive: true });

  (function loop() {
    px = lerp(px, tx, .06); py = lerp(py, ty, .06);
    parEls.forEach(el => { el.style.setProperty('--px', px.toFixed(3)); el.style.setProperty('--py', py.toFixed(3)); });
    if (glow) glow.style.transform = `translate3d(${mx}px,${my}px,0)`;
    stepTilt();
    requestAnimationFrame(loop);
  })();

  /* ---------- carduri: spotlight (un singur strat plutitor) + tilt 3D ---------- */
  const CARD = ['.surface-card', '.stat-card', '.platform-card', '.step-card', '.connect-panel', '.help-panel', '.news-card', '.mafia-feature',
    '.info-panel', '.steps-panel', '.mini-stats article', '.staff-role-card', '.quick-action', '.application-entry', '.docs-member-record',
    '.admin-event-entry', '.application-control-item', '.sidebar-panel', '.hero-stat', '[class$="-card"]', '[class*="-card "]'].join(',');
  const NO = '.gate-card,.tilt,.welcome-panel,.fx-glow';
  const ov = Object.assign(document.createElement('div'), { className: 'fx-glow' });
  document.body.append(ov);
  const meta = new WeakMap();
  const tiltable = (el, r) => FINE && !RM && !el.matches('button,a') && r.width > 130 && r.width < 800 && r.height < 560 &&
    !el.querySelector('table,input,select,textarea,form,[contenteditable]');
  let cur = null;
  document.addEventListener('pointermove', e => {
    let c = e.target.closest?.(CARD);
    if (c && (c.matches(NO) || c.closest('.tilt'))) c = null;
    if (c !== cur) {
      if (cur) { const t = tilts.get(cur); if (t) { t.tx = 0; t.ty = 0; } }
      cur = c;
      if (!c) { ov.style.opacity = 0; return; }
      meta.set(c, { br: getComputedStyle(c).borderRadius });
    }
    if (!c) return;
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    ov.style.cssText = `opacity:1;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${meta.get(c).br};--sx:${x}px;--sy:${y}px;transform:${c.style.transform || 'none'}`;
    if (tiltable(c, r)) {
      const a = Math.max(2, Math.min(9, 2300 / r.width));
      const t = tilts.get(c) || { rx: 0, ry: 0 }; t.ty = (x / r.width - .5) * 2 * a; t.tx = (.5 - y / r.height) * 2 * a * .8; tilts.set(c, t);
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { ov.style.opacity = 0; cur = null; tilts.forEach(t => { t.tx = 0; t.ty = 0; }); });
  addEventListener('scroll', () => { ov.style.opacity = 0; }, { passive: true });
  function stepTilt() {
    tilts.forEach((t, el) => {
      t.rx = lerp(t.rx, t.tx || 0, .16); t.ry = lerp(t.ry, t.ty || 0, .16);
      const rest = el !== cur && Math.abs(t.rx) < .02 && Math.abs(t.ry) < .02;
      if (rest || !el.isConnected) { el.style.transform = ''; tilts.delete(el); return; }
      const tr = `perspective(900px) rotateX(${t.rx.toFixed(2)}deg) rotateY(${t.ry.toFixed(2)}deg) scale(1.012)`;
      el.style.transform = tr; if (el === cur) ov.style.transform = tr;
    });
  }

  /* ---------- ripple pe butoane ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('.btn,.btn-large,.primary-button,.secondary-button,.vreau');
    if (!b || RM) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    if (getComputedStyle(b).overflow === 'visible') b.style.overflow = 'hidden';
    const s = Object.assign(document.createElement('span'), { className: 'fx-ripple' });
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.append(s); setTimeout(() => s.remove(), 650);
  });

  /* ---------- apariție la scroll (Web Animations, nu atinge CSS-ul paginii) ---------- */
  const REV = ['.page-heading', '.stat-card', '.surface-card', '.sync-banner', '.platform-card', '.step-card', '.connect-panel', '.help-panel',
    '.news-card', '.news-row', '.event-item', '.mafia-feature', '.info-panel', '.steps-panel', '.mini-stats article', '.staff-role-card',
    '.section-heading', '.shop-heading-row', 'main h2', '.footer-col', '.sidebar-panel', '[class$="-card"]'].join(',');
  let batch = 0;
  const rio = RM ? null : new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    rio.unobserve(e.target);
    if (e.target.closest('.admin-sidebar')) return;
    e.target.animate([{ opacity: 0, transform: 'translateY(38px) scale(.97)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 850, delay: Math.min(batch++, 8) * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    requestAnimationFrame(() => batch = 0);
  }), { rootMargin: '0px 0px 80px 0px' });
  const reveal = root => {
    if (!rio || ADMIN) return;
    const list = root.matches?.(REV) ? [root] : [];
    root.querySelectorAll && list.push(...root.querySelectorAll(REV));
    list.forEach(el => { if (el.dataset.rv || el.closest('[class*="hero"]') && !el.matches(PAR)) return; el.dataset.rv = '1'; rio.observe(el); });
  };

  const scan = root => reveal(root);
  scan(document.body);
  parEls = $(PAR); parEls.forEach(el => el.classList.add('fx-par'));
  let pend = false; const nodes = new Set();
  new MutationObserver(ms => {
    ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !n.classList.contains('fx-glow') && !n.classList.contains('fx-ripple')) nodes.add(n); }));
    if (pend) return; pend = true;
    requestAnimationFrame(() => { pend = false; nodes.forEach(scan); nodes.clear(); parEls = $('.fx-par'); });
  }).observe(document.body, { childList: true, subtree: true });

  /* ---------- tranziție între pagini ---------- */
  const cv = Object.assign(document.createElement('div'), { className: 'fx-curtain', innerHTML: '<span>GL</span>' });
  document.body.append(cv);
  if (!RM && sessionStorage.getItem('fx-pt')) {
    sessionStorage.removeItem('fx-pt');
    cv.classList.add('arrive');
    requestAnimationFrame(() => requestAnimationFrame(() => cv.classList.remove('arrive')));
  }
  addEventListener('pageshow', e => { if (e.persisted) cv.classList.remove('in'); });
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (RM || !a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (a.target && a.target !== '_self' || a.hasAttribute('download')) return;
    let u; try { u = new URL(a.href, location.href); } catch { return; }
    if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return;
    if (u.pathname === location.pathname && u.search === location.search) return;
    e.preventDefault(); sessionStorage.setItem('fx-pt', '1'); cv.classList.add('in');
    setTimeout(() => { location.href = u.href; }, 420);
  });

  /* ---------- fundal 3D ambiental (three.js) ---------- */
  const withThree = cb => {
    if (window.THREE) return cb(window.THREE);
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    s.onload = () => { cb(window.THREE); window.dispatchEvent(new Event('fx:three')); };
    document.head.append(s);
  };
  window.__fxThree = withThree;
  if (RM || innerWidth < 640 || matchMedia('(prefers-reduced-data:reduce)').matches) return;
  withThree(T => {
    const cvs = Object.assign(document.createElement('canvas'), { className: 'fx-bg' });
    document.body.prepend(cvs);
    const r = new T.WebGLRenderer({ canvas: cvs, alpha: true, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 100); cam.position.z = 14;
    const rs = () => { r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
    addEventListener('resize', rs); rs();
    const col = [0x00e2cf, 0x2a6bff, 0x00e2cf, 0xff2a4d, 0x00e2cf, 0x2a6bff];
    const geos = [new T.IcosahedronGeometry(1.7, 0), new T.OctahedronGeometry(1.3), new T.TorusGeometry(1.5, .26, 12, 56), new T.TetrahedronGeometry(1.3), new T.TorusKnotGeometry(1.1, .24, 100, 10), new T.DodecahedronGeometry(1.2)];
    const shapes = geos.map((g, i) => {
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col[i], wireframe: true, transparent: true, opacity: ADMIN ? .1 : .2 }));
      const side = i % 2 ? 1 : -1;
      m.position.set(side * (8 + (i % 3) * 1.6), -i * 7 + 2, -2 - (i % 3) * 3);
      m.userData = { s: .004 + i * .0012, i }; sc.add(m); return m;
    });
    const N = 420, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([(Math.random() - .5) * 38, 6 - Math.random() * 50, (Math.random() - .5) * 18], i * 3);
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); })();
    const pts = new T.Points(pg, new T.PointsMaterial({ size: .16, map: dot, color: 0x7ff6ec, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending }));
    sc.add(pts);
    let vis = true; document.addEventListener('visibilitychange', () => vis = !document.hidden);
    let sy = 0;
    (function frame(t) {
      if (vis) {
        const h = document.documentElement, max = Math.max(1, h.scrollHeight - innerHeight);
        sy = lerp(sy, scrollY / max, .07);
        cam.position.y = -sy * 34; cam.position.x = px * 1.2; cam.rotation.y = -px * .04; cam.rotation.x = py * .03;
        shapes.forEach(m => { m.rotation.x += m.userData.s; m.rotation.y += m.userData.s * 1.4; });
        pts.rotation.y = t * .00003;
        r.render(sc, cam);
      }
      requestAnimationFrame(frame);
    })(0);
  });
})();
