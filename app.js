const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

// The desk seen from above: prints slide, turn and stop by friction. Grab one off centre and it swings from your finger.
const desk = $('.desk');
if (!still && matchMedia('(min-width: 48rem)').matches) {
  const DRAG = 3.4; let W, H, raf = 0, last = 0, top = 10, held = null;
  const items = $$('.loose').map((el) => ({ el, a: parseFloat(getComputedStyle(el).getPropertyValue('--a')), va: 0, vx: 0, vy: 0 }));
  const size = () => { const w = W, h = H; W = desk.clientWidth; H = desk.clientHeight; items.forEach((p) => {
    p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; p.r = Math.min(p.w, p.h) * 0.5;
    if (w) { p.x *= W / w; p.y *= H / h; p.hx *= W / w; p.hy *= H / h; } else { p.x = (W * p.el.style.getPropertyValue('--x')) / 100; p.y = (H * p.el.style.getPropertyValue('--y')) / 100; p.hx = p.x; p.hy = p.y; p.ha = p.a; }
  }); };
  const paint = (p) => { p.el.style.left = '0'; p.el.style.top = '0'; p.el.style.rotate = 'none'; p.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.a.toFixed(2)}deg)`; };
  const step = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now; const f = Math.exp(-DRAG * dt); let awake = !!held;
    items.forEach((p) => {
      if (p === held) {
        const t = (p.a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), gx = p.gx * c - p.gy * s, gy = p.gx * s + p.gy * c, fx = p.tx - p.x - gx, fy = p.ty - p.y - gy;
        p.vx = fx * 16; p.vy = fy * 16; p.va = p.va * Math.exp(-5 * dt) + ((gx * fy - gy * fx) / (p.w * p.h)) * 900 * dt * 6;
      } else if (p.in) { awake = true; p.t += dt; const k = Math.exp(-DRAG * p.t); p.in = p.t < 2.2; p.x = p.hx + p.dx * k; p.y = p.hy + p.dy * k; p.a = p.ha + p.da * k; return; } else {
        p.vx *= f; p.vy *= f; p.va *= f; const mx = p.w * 0.4, my = p.h * 0.42;
        if (p.x < mx) { p.vx += (mx - p.x) * 60 * dt; } if (p.x > W - mx) { p.vx -= (p.x - W + mx) * 60 * dt; }
        if (p.y < my) { p.vy += (my - p.y) * 60 * dt; } if (p.y > H - my) { p.vy -= (p.y - H + my) * 60 * dt; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.va) > 1.5) awake = true;
    });
    // a moving print knocks the ones it runs into
    items.forEach((p) => { const v = Math.hypot(p.vx, p.vy); if (v < 160 || p.in) return; items.forEach((q) => { if (q === p || q === held || q.in) return; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < p.r + q.r && dx * p.vx + dy * p.vy > 0) { const k = Math.min(1, v / 900) * 22 * dt * 60; q.vx += (dx / d) * k; q.vy += (dy / d) * k; q.va += ((dx * p.vy - dy * p.vx) / (d * 900)) * k; } }); });
    items.forEach(paint); raf = awake ? requestAnimationFrame(step) : 0;
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  size();
  // slide in from the right and lose speed to friction. Worked out from home, so a slow frame cannot leave a print in the wrong place.
  items.forEach((p, i) => { p.in = true; p.t = 0; p.dx = W * 0.75 + p.w + i * 60; p.dy = 40 + (i % 3) * 30; p.da = (i % 2 ? 1 : -1) * 70; p.x += p.dx; p.y += p.dy; p.a += p.da; paint(p); });
  document.fonts.ready.then(wake);
  items.forEach((p) => {
    const a = $('a', p.el); let moved = 0, sx, sy;
    a.addEventListener('dragstart', (e) => e.preventDefault());
    a.addEventListener('pointerdown', (e) => {
      if (e.button) return; const r = desk.getBoundingClientRect(), dx = e.clientX - r.left - p.x, dy = e.clientY - r.top - p.y, t = (-p.a * Math.PI) / 180;
      p.gx = dx * Math.cos(t) - dy * Math.sin(t); p.gy = dx * Math.sin(t) + dy * Math.cos(t); p.tx = e.clientX - r.left; p.ty = e.clientY - r.top; p.in = false; moved = 0; sx = e.clientX; sy = e.clientY;
      held = p; p.el.style.zIndex = ++top; p.el.classList.add('is-held'); a.setPointerCapture(e.pointerId); wake();
    });
    a.addEventListener('pointermove', (e) => { if (held !== p) return; const r = desk.getBoundingClientRect(); p.tx = e.clientX - r.left; p.ty = e.clientY - r.top; moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); });
    const drop = () => { if (held !== p) return; held = null; p.el.classList.remove('is-held'); const v = Math.hypot(p.vx, p.vy), k = Math.min(1, 2200 / (v || 1)); p.vx *= k; p.vy *= k; p.va = Math.max(-420, Math.min(420, p.va)); wake(); };
    a.addEventListener('pointerup', drop); a.addEventListener('pointercancel', drop);
    a.addEventListener('click', (e) => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } });
  });
  new ResizeObserver(() => { if (desk.clientWidth !== W || desk.clientHeight !== H) { size(); wake(); } }).observe(desk);
}

// films play only while you can see them
const films = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting: on }) => { if (on && !still) v.play().catch(() => {}); else v.pause(); }), { threshold: 0.2 });
$$('main video').forEach((v) => films.observe(v));

// the desk takes the colour of the piece in the middle of the screen
const ground = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) document.body.dataset.on = e.target.dataset.ground || 'desk'; }), { rootMargin: '-50% 0px -50% 0px' });
$$('[data-ground], .hero').forEach((s) => ground.observe(s));

// the picture comes to the pointer and leans the way it is moving
if (mouse) {
  const peek = $('.peek'), img = $('img', peek); let x = 0, y = 0, tx = 0, ty = 0, a = 0, raf = 0;
  const step = () => { const dx = (tx - x) * (still ? 1 : 0.16), dy = (ty - y) * (still ? 1 : 0.16); x += dx; y += dy; a += ((still ? 0 : Math.max(-14, Math.min(14, dx * 0.55))) - a) * 0.14; peek.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${a.toFixed(2)}deg)`; raf = Math.abs(dx) + Math.abs(dy) + Math.abs(a) > 0.05 ? requestAnimationFrame(step) : 0; };
  const go = (e) => { tx = Math.min(innerWidth - 270, e.clientX + 28); ty = Math.max(70, Math.min(innerHeight - (peek.offsetHeight || 300) - 12, e.clientY - 130)); if (!raf) raf = requestAnimationFrame(step); };
  $$('.group a').forEach((l) => { l.addEventListener('pointerenter', (e) => { img.src = $('img', l).src; go(e); if (!peek.classList.contains('is-on')) { x = tx; y = ty; } peek.classList.add('is-on'); }); l.addEventListener('pointermove', go); });
  $('.groups').addEventListener('pointerleave', () => peek.classList.remove('is-on'));
}

// a piece opens over the page. The address changes with it, so a piece can be linked and Back closes it.
const sheet = $('.sheet'), body = $('.sheet__body'), play = $('.sheet__play'); let from = null, ours = false, watch = false;
const swap = (fn, a, b) => {
  if (still || !document.startViewTransition) { fn(); return; }
  if (a) a.style.viewTransitionName = 'piece';
  const t = document.startViewTransition(() => { if (a) a.style.viewTransitionName = ''; fn(); const n = b(); if (n) n.style.viewTransitionName = 'piece'; });
  t.finished.finally(() => { const n = b(); if (n) n.style.viewTransitionName = ''; });
};
const face = (el) => el && (el.matches('img, video') ? el : $('img, video', el)), seen = (el) => { const r = el && el.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < innerHeight ? el : null; };
const put = () => { const c = $('.case', body); if (c) $('.cases').append(c); play.replaceChildren(); };
const route = () => {
  const id = decodeURIComponent(location.hash.slice(1)), c = id && document.getElementById(id), piece = c && c.classList.contains('case') ? c : null;
  if (piece && sheet.open && body.contains(piece)) return;
  if (piece) { const pk = $('.peek.is-on img'), src = seen(from && from.closest('.group') ? pk : face(from)); swap(() => { put(); body.append(piece); const reel = watch && $('a[href$=".mp4"]', piece); watch = false; if (reel) show(film(reel)); if (!sheet.open) sheet.showModal(); sheet.setAttribute('aria-label', $('h3', piece).textContent); sheet.scrollTop = 0; $('.peek').classList.remove('is-on'); }, src, () => $('video', play) || seen($('.stills img, .shot img', body))); }
  else if (sheet.open) { const back = from; swap(() => { put(); sheet.close(); if (back) back.focus({ preventScroll: true }); }, seen($('.stills img, .shot img', body)), () => back && !back.closest('.group') ? seen(face(back)) : null); from = null; }
};
addEventListener('hashchange', route);
document.addEventListener('click', (e) => { const l = e.target.closest('a[href^="#"]'); if (l && !sheet.contains(l)) { watch = l.hasAttribute('data-play'); from = l.closest('.loose, .shot, .group a') || $('.shot, .fan img:nth-child(2)', l.closest('.big') || document.createElement('i')) || l; if (from.classList.contains('loose')) from = l; ours = true; } });
const shut = () => { if (!location.hash) { swap(() => { play.replaceChildren(); sheet.close(); }, null, () => null); return; } if (ours) { ours = false; history.back(); } else { history.replaceState(null, '', location.pathname); route(); } };
$('[data-close]').addEventListener('click', shut); sheet.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
const show = (el) => { play.replaceChildren(el); sheet.scrollTop = 0; };
const film = (l) => { const v = Object.assign(document.createElement('video'), { src: l.href, controls: true, autoplay: true, playsInline: true }); v.setAttribute('aria-label', l.textContent); return v; };
sheet.addEventListener('click', (e) => { const l = e.target.closest('a[href$=".mp4"]'); if (!l) return; e.preventDefault(); show(film(l)); });
$('[data-reel]').addEventListener('click', () => { const f = Object.assign(document.createElement('iframe'), { src: 'https://www.youtube-nocookie.com/embed/AwFFk61vLZo?rel=0&autoplay=1', title: 'Showreel: products, launch films and automation by Mayowa Owoeye', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' }); put(); sheet.setAttribute('aria-label', 'Showreel'); sheet.showModal(); show(f); });
if (location.hash) route();
