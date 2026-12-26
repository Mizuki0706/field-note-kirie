/* =====================================================================
   野帳 — 切り絵版(試作)
   ・TOPの写真と地図の上を、ハサミでくるっとなぞって切り抜く
   ・記録が紙を貼るように出てくる
   ===================================================================== */
(() => {
  /* ---------- TOP: 写真と地図の上を、くるっとなぞって切り抜く ----------
     囲ったところの中に何かが出てくる(中身は検討中。いまは白い紙)。縁は細い白い線。
     右下の reset で切り抜きだけを消す(日本地図はそのまま) */
  const hero = document.getElementById('cutHero');
  const cut = document.getElementById('heroCut');
  if (!hero || !cut) return;
  const cctx = cut.getContext('2d');
  const scissors = document.getElementById('scissors');
  const bladeA = scissors && scissors.querySelector('.blade.a'), bladeB = scissors && scissors.querySelector('.blade.b');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, dpr = 1;
  const shapes = [];   // 切り抜いた形(画面の幅・高さに対する割合で持つ。大きさが変わっても描き直せる)
  let pts = null, angle = -Math.PI / 4, snip = 0;

  function fillShape(p, k) {
    // 中身(仮): うっすら白く明るくするだけ。中身が決まったらここで描く
    cctx.save(); cctx.globalAlpha = k * .32;
    cctx.beginPath(); p.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.closePath();
    cctx.fillStyle = '#FBFAF6'; cctx.fill();
    cctx.restore();
  }
  function edgeShape(p) {
    cctx.save(); cctx.lineJoin = 'round'; cctx.lineCap = 'round';
    cctx.strokeStyle = 'rgba(255,255,255,.95)'; cctx.lineWidth = 1.2;
    cctx.beginPath(); p.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.closePath(); cctx.stroke();
    cctx.restore();
  }
  const toPx = sh => sh.map(q => ({ x: q.x * W, y: q.y * H }));
  function draw(fade) {
    cctx.setTransform(1, 0, 0, 1, 0, 0); cctx.clearRect(0, 0, cut.width, cut.height); cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    shapes.forEach((sh, i) => fillShape(toPx(sh), i === shapes.length - 1 && fade != null ? fade : 1));
    shapes.forEach(sh => edgeShape(toPx(sh)));
    // なぞっている途中の線
    if (pts && pts.length > 1) {
      cctx.save(); cctx.lineJoin = 'round'; cctx.lineCap = 'round';
      cctx.strokeStyle = 'rgba(255,255,255,.95)'; cctx.lineWidth = 1.2; cctx.setLineDash([5, 4]);
      cctx.beginPath(); pts.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.stroke();
      cctx.restore();
    }
  }
  function resize() {
    const r = hero.getBoundingClientRect();
    if (Math.round(r.width) === W && Math.round(r.height) === H) return;
    W = Math.round(r.width); H = Math.round(r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
    cut.width = W * dpr; cut.height = H * dpr; draw();
  }
  const local = e => { const r = hero.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function moveScissors(p, moving) {
    if (!scissors) return;
    scissors.style.transform = `translate(${p.x}px,${p.y}px) rotate(${angle}rad)`;
    if (moving) snip += .55;
    const open = moving || !pts ? 14 * (0.5 + 0.5 * Math.cos(snip)) + 2 : 16;
    bladeA.style.transform = `rotate(${-open}deg)`; bladeB.style.transform = `rotate(${open}deg)`;
  }
  const polyArea = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j].x + p[i].x) * (p[j].y - p[i].y); return Math.abs(a / 2); };
  function finishCut() {
    const p = pts; pts = null;
    if (!p || p.length < 6 || polyArea(p) < 900) { draw(); return; }
    shapes.push(p.map(q => ({ x: q.x / W, y: q.y / H })));
    if (reduce) { draw(); return; }
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 450); draw(k); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // 指で触ったときは touch で受け取る(スマホのブラウザがスクロールと取りちがえて途中で止めないように)
  hero.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0 || e.target.closest('.hero-reset')) return;
    e.preventDefault();   // 写真をドラッグしてしまわないように
    hero.setPointerCapture(e.pointerId);
    pts = [local(e)]; draw();
  });
  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const p = local(e);
    if (e.pointerType === 'mouse') hero.classList.add('has-cursor');
    if (pts) {
      const l = pts[pts.length - 1], dx = p.x - l.x, dy = p.y - l.y;
      if (dx * dx + dy * dy > 16) {
        pts.push(p);
        const a = Math.atan2(dy, dx); let d = a - angle; d = Math.atan2(Math.sin(d), Math.cos(d)); angle += d * .35;
        draw(); moveScissors(p, true);
        // 始点に戻ってきたら、そこで切り抜く
        const s = pts[0];
        if (pts.length > 12 && Math.hypot(p.x - s.x, p.y - s.y) < 14) finishCut();
        return;
      }
    }
    moveScissors(p, false);
  });
  const end = e => { if (e && e.pointerType === 'touch') return; if (pts) finishCut(); };
  hero.addEventListener('pointerup', end);
  hero.addEventListener('pointercancel', end);
  const tp = e => local(e.touches[0] || e.changedTouches[0]);
  hero.addEventListener('touchstart', e => {
    if (e.target.closest('.hero-reset') || e.touches.length > 1) return;
    e.preventDefault(); pts = [tp(e)]; draw();
  }, { passive: false });
  hero.addEventListener('touchmove', e => {
    if (!pts) return; e.preventDefault();
    const p = tp(e), l = pts[pts.length - 1];
    if ((p.x - l.x) ** 2 + (p.y - l.y) ** 2 > 16) {
      pts.push(p); draw();
      const s = pts[0];
      if (pts.length > 12 && Math.hypot(p.x - s.x, p.y - s.y) < 14) finishCut();
    }
  }, { passive: false });
  hero.addEventListener('touchend', () => { if (pts) finishCut(); });
  hero.addEventListener('touchcancel', () => { if (pts) finishCut(); });
  hero.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pts) hero.classList.remove('has-cursor'); });
  document.getElementById('heroReset').addEventListener('click', () => { shapes.length = 0; pts = null; draw(); });

  // 画面の高さ: ヘッダーの下から画面の下まで。スマホは下に少しだけ次の段をのぞかせ、そこを触ってスクロールできるようにする
  const header = document.querySelector('header');
  function fit() {
    const hh = header ? header.getBoundingClientRect().height : 62, narrow = innerWidth <= 760;
    hero.style.setProperty('--hero-h', Math.max(380, Math.round(innerHeight - hh - (narrow ? 56 : 0))) + 'px');
  }
  let lastW = innerWidth, lastH = innerHeight;
  fit(); resize();
  window.addEventListener('resize', () => {
    // スマホでスクロールするとツールバーが出入りして高さが少し変わる。幅が変わったときと、高さが大きく変わったときだけ合わせ直す
    if (innerWidth !== lastW || Math.abs(innerHeight - lastH) > 160) { lastW = innerWidth; lastH = innerHeight; fit(); }
    W = H = 0; resize();
  });
  moveScissors({ x: -100, y: -100 }, false);
})();

(() => {
  /* ---------- 紙を貼るように出てくる ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  function watch(root) {
    (root || document).querySelectorAll('.entry, .o-card, .scenery-grid > *, .trip-entry, .cta-box').forEach(el => {
      if (el.classList.contains('kr-pop')) return;
      el.classList.add('kr-pop'); el.style.setProperty('--kr-rot', ((Math.random() - .5) * 2.4).toFixed(2) + 'deg');
      io.observe(el);
    });
  }
  new MutationObserver(() => watch()).observe(document.body, { childList: true, subtree: true });

  watch();
})();
