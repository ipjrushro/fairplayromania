/* GoldLegacy Control Center — PREMIUM (doar efecte; nu atinge logica din admin.js) */
(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const $ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- numere care urcă singure ---------- */
  if (!RM) $('.stat-card b').forEach(el => {
    let busy = false;
    const obs = new MutationObserver(() => {
      if (busy) return;
      const txt = el.textContent.trim(), end = parseInt(txt, 10);
      if (!/^\d+$/.test(txt) || end < 2) return;
      busy = true; let t0;
      const step = t => {
        t0 ??= t; const p = Math.min((t - t0) / 1000, 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(step);
        else { el.textContent = end; obs.takeRecords(); busy = false; }
      };
      requestAnimationFrame(step);
    });
    obs.observe(el, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- paletă de comenzi: Ctrl/Cmd + K ---------- */
  const EXTRA = [['↖', 'Înapoi la site', '/'], ['▤', 'Regulament', '/regulament.html'], ['▣', 'Evenimente (public)', '/evenimente'], ['✧', 'Magazin', '/magazin.html'], ['✉', 'Aplică în Staff', '/aplica']];
  const box = document.createElement('div');
  box.className = 'cmdk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Navigare rapidă');
  box.innerHTML = '<div class="cmdk-box"><label class="cmdk-in"><span>⌕</span><input type="text" placeholder="Navighează către… (ex: staff, aplicații)" autocomplete="off" spellcheck="false"></label><div class="cmdk-list"></div><div class="cmdk-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> navighează</span><span><kbd>Enter</kbd> deschide</span><span><kbd>Esc</kbd> închide</span></div></div>';
  document.body.append(box);
  const input = $('input', box)[0], list = $('.cmdk-list', box)[0];
  let items = [], idx = 0;
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const build = () => {
    const nav = $('.admin-nav .nav-item').filter(b => !b.hidden).map(b => {
      const c = b.cloneNode(true); c.querySelectorAll('.nav-count,.nav-ico').forEach(n => n.remove());
      return { ico: $('.nav-ico', b)[0]?.textContent || '◈', label: c.textContent.trim(), tag: 'SECȚIUNE', run: () => b.click() };
    });
    return nav.concat(EXTRA.map(([ico, label, href]) => ({ ico, label, tag: 'LINK', run: () => { location.href = href; } })));
  };
  const render = () => {
    const q = norm(input.value.trim());
    const all = build().filter(i => !q || norm(i.label).includes(q));
    items = all; idx = Math.min(idx, Math.max(0, all.length - 1));
    list.innerHTML = all.length ? '' : '<div class="cmdk-empty">Nimic găsit</div>';
    all.forEach((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cmdk-item' + (i === idx ? ' on' : '');
      b.innerHTML = `<span>${it.ico}</span>${it.label}<small>${it.tag}</small>`;
      b.addEventListener('mouseenter', () => { idx = i; $('.cmdk-item', list).forEach((x, j) => x.classList.toggle('on', j === i)); });
      b.addEventListener('click', () => { close(); it.run(); });
      list.append(b);
    });
  };
  const open = () => { if (document.getElementById('adminApp')?.hidden) return; box.classList.add('open'); input.value = ''; idx = 0; render(); setTimeout(() => input.focus(), 30); };
  const close = () => box.classList.remove('open');
  input.addEventListener('input', () => { idx = 0; render(); });
  box.addEventListener('click', e => { if (e.target === box) close(); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box.classList.contains('open') ? close() : open(); return; }
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length);
      $('.cmdk-item', list).forEach((x, j) => { x.classList.toggle('on', j === idx); if (j === idx) x.scrollIntoView({ block: 'nearest' }); });
    } else if (e.key === 'Enter' && items[idx]) { e.preventDefault(); const it = items[idx]; close(); it.run(); }
  });
  const right = document.querySelector('.topbar-right');
  if (right) {
    const pill = document.createElement('button');
    pill.type = 'button'; pill.className = 'cmdk-pill'; pill.setAttribute('aria-label', 'Navigare rapidă'); pill.innerHTML = '<b>⌕</b><span>Navigare rapidă</span><kbd>Ctrl K</kbd>';
    pill.addEventListener('click', open); right.prepend(pill);
  }

  /* ---------- card de autentificare: înclinare 3D ---------- */
  if (!RM && matchMedia('(pointer:fine)').matches) $('.gate-card').forEach(g => {
    g.addEventListener('pointermove', e => {
      const r = g.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      g.style.transform = `perspective(1000px) rotateY(${x * 9}deg) rotateX(${-y * 8}deg)`;
    });
    g.addEventListener('pointerleave', () => { g.style.transform = ''; });
  });

  /* ---------- obiect 3D în panoul de bun venit ---------- */
  const art = document.querySelector('.welcome-art');
  if (art && !RM && window.__fxThree) window.__fxThree(T => {
    const cv = document.createElement('canvas'); art.append(cv);
    const r = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(380, 320, false);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(42, 380 / 320, .1, 50); cam.position.z = 8.4;
    const g = new T.Group(); sc.add(g);
    const wire = c => new T.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: .55 });
    const shell = new T.Mesh(new T.IcosahedronGeometry(1.45, 1), wire(0x00e2cf));
    const inner = new T.Mesh(new T.OctahedronGeometry(.8), new T.MeshBasicMaterial({ color: 0x00e2cf, transparent: true, opacity: .9 }));
    const innerW = new T.Mesh(new T.OctahedronGeometry(.95), new T.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: .7 }));
    g.add(shell, inner, innerW);
    const ring = (rad, c, rx, rz) => { const m = new T.Mesh(new T.TorusGeometry(rad, .014, 8, 120), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .8 })); m.rotation.set(rx, 0, rz); g.add(m); return m; };
    const r1 = ring(2.05, 0x00e2cf, 1.2, .2), r2 = ring(2.35, 0x2a6bff, .4, -.6), r3 = ring(1.78, 0xffd9a0, 2.2, .9);
    const N = 70, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, rr = 2.1 + Math.random() * .9; pos.set([Math.cos(a) * rr, (Math.random() - .5) * 1.8, Math.sin(a) * rr], i * 3); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pts = new T.Points(pg, new T.PointsMaterial({ size: .06, color: 0x9ffcf4, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false })); g.add(pts);
    art.classList.add('fx3d');
    let mx = 0, my = 0, vis = true;
    addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    new IntersectionObserver(e => vis = e[0].isIntersecting).observe(art);
    (function loop(t) {
      if (vis && !document.hidden) {
        t *= .001;
        shell.rotation.y = t * .5; shell.rotation.x = t * .25; inner.rotation.y = -t * .9; innerW.rotation.x = t * .6; innerW.rotation.z = t * .4;
        r1.rotation.z += .006; r2.rotation.z -= .005; r3.rotation.x += .007; pts.rotation.y = t * .25;
        const s = 1 + Math.sin(t * 2) * .035; inner.scale.setScalar(s);
        g.rotation.y += (mx * .6 - g.rotation.y) * .06; g.rotation.x += (my * .4 - g.rotation.x) * .06;
        r.render(sc, cam);
      }
      requestAnimationFrame(loop);
    })(0);
  });
})();
