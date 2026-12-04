/* GoldLegacy THEME — doar efecte vizuale (nu atinge logica site-ului sau a panoului admin) */
(() => {
  'use strict';
  if (window.__glTheme) return; window.__glTheme = true;
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const FINE = matchMedia('(pointer:fine)').matches;
  const ADMIN = document.body.classList.contains('admin-body');
  const $ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- aurore în fundal ---------- */
  if (!RM) {
    const a = document.createElement('div');
    a.className = 'gl-aurora'; a.setAttribute('aria-hidden', 'true');
    a.innerHTML = '<i></i><i></i><i></i>';
    document.body.prepend(a);
  }

  /* ---------- scântei / jar care urcă + urmă la cursor + explozie la click ---------- */
  if (!RM) {
    const cv = document.createElement('canvas');
    cv.className = 'gl-embers'; cv.setAttribute('aria-hidden', 'true');
    document.body.append(cv);
    const ctx = cv.getContext('2d');
    const DPR = Math.min(devicePixelRatio || 1, 1.5);
    let W = 0, H = 0;
    const resize = () => {
      W = innerWidth; H = innerHeight;
      cv.width = W * DPR; cv.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    };
    resize(); addEventListener('resize', resize);

    const COLORS = [[255, 214, 70], [255, 184, 0], [255, 140, 30], [255, 96, 40], [255, 57, 79]];
    const parts = [];
    const MAX = ADMIN ? 34 : (innerWidth < 700 ? 30 : 64);
    const spawn = (x, y, burst) => {
      const c = COLORS[(Math.random() * COLORS.length) | 0];
      const p = {
        x: x ?? Math.random() * W, y: y ?? H + 10,
        r: burst ? 1 + Math.random() * 2.4 : .7 + Math.random() * 2.2,
        vx: burst ? (Math.random() - .5) * 6 : (Math.random() - .5) * .5,
        vy: burst ? (Math.random() - .8) * 6 : -(.35 + Math.random() * 1.1),
        life: 1, decay: burst ? .018 + Math.random() * .02 : .0016 + Math.random() * .0036,
        ph: Math.random() * 6.28, c, burst: !!burst
      };
      parts.push(p);
    };
    for (let i = 0; i < MAX; i++) { spawn(undefined, Math.random() * H); parts[i].life = Math.random(); }

    let visible = true, mx = -1, my = -1, lastTrail = 0;
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) loop(); });
    if (FINE) {
      addEventListener('pointermove', e => {
        mx = e.clientX; my = e.clientY;
        const t = performance.now();
        if (t - lastTrail > 55 && parts.length < MAX + 60) { lastTrail = t; spawn(mx + (Math.random() - .5) * 8, my + (Math.random() - .5) * 8, true); const p = parts[parts.length - 1]; p.vx *= .3; p.vy = -Math.random() * 1.2; p.decay = .03; }
      }, { passive: true });
    }
    addEventListener('pointerdown', e => {
      if (!e.target.closest('a,button,.btn,.primary-button,.secondary-button,[role=button]')) return;
      for (let i = 0; i < 22; i++) spawn(e.clientX, e.clientY, true);
    }, { passive: true });

    let raf = 0;
    function loop() {
      cancelAnimationFrame(raf);
      if (!visible) return;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.ph += .03;
        p.x += p.vx + (p.burst ? 0 : Math.sin(p.ph) * .35);
        p.y += p.vy;
        if (p.burst) { p.vy += .09; p.vx *= .985; }
        p.life -= p.decay;
        if (p.life <= 0 || p.y < -20) {
          if (p.burst || parts.length > MAX) { parts.splice(i, 1); continue; }
          Object.assign(p, { x: Math.random() * W, y: H + 10, life: 1 }); continue;
        }
        const a = Math.max(0, p.life) * (p.burst ? 1 : .85);
        const [r, g, b] = p.c;
        const rad = p.r * (p.burst ? 1 : (.7 + p.life * .6));
        const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad * 5);
        gr.addColorStop(0, `rgba(${r},${g},${b},${a})`);
        gr.addColorStop(.25, `rgba(${r},${g},${b},${a * .45})`);
        gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(p.x, p.y, rad * 5, 0, 6.2832); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(loop);
    }
    loop();
  }

  /* ---------- bandă rulantă pe paginile secundare ---------- */
  (function marquee() {
    if (ADMIN) return;
    const top = document.querySelector('.topbar');
    if (!top || document.querySelector('.ticker,.gl-marquee')) return;
    const items = ['GOLDLEGACY ROLEPLAY', 'ORAȘUL E AL TĂU', 'SCRIE-ȚI POVESTEA', 'COMUNITATE ACTIVĂ', 'EVENIMENTE SĂPTĂMÂNALE', 'INTRĂ PE DISCORD'];
    const row = items.map(t => `<span>${t}</span><b>✦</b>`).join('');
    const m = document.createElement('div');
    m.className = 'gl-marquee'; m.setAttribute('aria-hidden', 'true');
    m.innerHTML = `<div class="gl-marquee-track">${row}${row}${row}${row}</div>`;
    top.insertAdjacentElement('afterend', m);
  })();

  /* ---------- apariție la scroll (și pentru conținut generat dinamic) ---------- */
  const REVEAL = [
    '.surface-card', '.stat-card', '.staff-role-card', '.step-card', '.connect-panel', '.help-panel',
    '.shop-category', '.public-event-card', '.media-card', '.shop-card', '.shop-item', '.quick-action',
    '.sidebar-panel', '.sanctions-overview', '.hero-stat', '.news-card', '.news-row', '.event-item',
    '.section-heading', '.events-section-heading', '.media-section-head', '.shop-heading-row',
    '.footer-col', '.form-field', '.application-card', '.rule-card', '.rule-section'
  ].join(',');
  const seen = new WeakSet();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target; io.unobserve(el);
    requestAnimationFrame(() => {
      el.classList.add('gl-in');
      setTimeout(() => el.classList.remove('gl-rv', 'gl-in'), 1100); // eliberez hover-ul/transform-ul original
    });
  }), { threshold: .08, rootMargin: '0px 0px -4% 0px' }) : null;

  function arm(root) {
    if (RM || !io) return;
    $(REVEAL, root).forEach(el => {
      if (seen.has(el) || el.dataset.r || el.closest('[data-r]') || el.closest('.gl-rv')) return;
      seen.add(el);
      const sibs = el.parentElement ? [...el.parentElement.children].filter(c => c.matches(REVEAL)) : [];
      el.style.setProperty('--gl-d', Math.min(sibs.indexOf(el), 6) * .08 + 's');
      el.classList.add('gl-rv');
      io.observe(el);
      setTimeout(() => { if (el.classList.contains('gl-rv') && !el.classList.contains('gl-in')) { el.classList.add('gl-in'); setTimeout(() => el.classList.remove('gl-rv', 'gl-in'), 1100); } }, 4500); // plasă de siguranță
    });
  }
  arm(document);
  let pend = 0;
  new MutationObserver(muts => {
    if (pend) return;
    if (!muts.some(m => m.addedNodes.length)) return;
    pend = setTimeout(() => { pend = 0; arm(document); }, 120);
  }).observe(document.body, { childList: true, subtree: true });

  /* ---------- butoane magnetice ---------- */
  if (FINE && !RM) {
    const MAG = '.btn-large,.btn-primary,.primary-button,.btn-outline';
    document.addEventListener('pointermove', e => {
      const b = e.target.closest && e.target.closest(MAG);
      $('.gl-mag-on').forEach(x => { if (x !== b) { x.style.setProperty('--gl-tx', '0px'); x.style.setProperty('--gl-ty', '0px'); x.classList.remove('gl-mag-on'); } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.classList.add('gl-mag', 'gl-mag-on');
      b.style.setProperty('--gl-tx', ((e.clientX - r.left - r.width / 2) * .14).toFixed(1) + 'px');
      b.style.setProperty('--gl-ty', ((e.clientY - r.top - r.height / 2) * .22).toFixed(1) + 'px');
    }, { passive: true });
    document.addEventListener('pointerleave', () => $('.gl-mag-on').forEach(x => { x.style.setProperty('--gl-tx', '0px'); x.style.setProperty('--gl-ty', '0px'); }), true);
  }
})();
