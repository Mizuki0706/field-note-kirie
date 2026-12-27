/* =====================================================================
   野帳 — 切り絵版(試作)
   ・TOPの写真と地図の上を、ハサミでくるっとなぞって切り抜く
   ・記録が紙を貼るように出てくる
   ===================================================================== */
(() => {
  /* ---------- TOP: 写真と地図の上を、くるっとなぞって切り抜く ----------
     囲ったところに、登録してある写真が1枚ずつ出てくる(囲うたびに別の写真)。縁は細い白い線。
     右下の reset で切り抜きだけを消す(日本地図はそのまま) */
  const hero = document.getElementById('cutHero');
  const cut = document.getElementById('heroCut');
  if (!hero || !cut) return;
  const cctx = cut.getContext('2d');
  const scissors = document.getElementById('scissors');
  const bladeA = scissors && scissors.querySelector('.blade.a'), bladeB = scissors && scissors.querySelector('.blade.b');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 囲った中に出す写真(登録してある地点と景色の写真。動画は除く)。並べ替えて、一巡するまで同じ写真は出さない
  const D = window.FIELDNOTES_PINNED || {};
  const isImg = p => typeof p === 'string' && p && !/^(idb:|blob:)/.test(p) && !/\.(mp4|mov|webm)(\?|#|$)/i.test(p);
  // 写真ごとに、枠のそばに出す文字も持つ(cutText = TOPの切り抜きに出す英語のひとこと。ないときは地点名、景色は説明か座標)
  const llFmt = (la, lo) => (la == null || lo == null) ? '' : `${Math.abs(la).toFixed(4)}°${la >= 0 ? 'N' : 'S'}  ${Math.abs(lo).toFixed(4)}°${lo >= 0 ? 'E' : 'W'}`;
  const pool = [], labels = new Map();
  (D.records || []).forEach(r => (r.photos && r.photos.length ? r.photos : (r.photo ? [r.photo] : [])).forEach(p => { if (isImg(p)) { pool.push(p); labels.set(p, r.cutText || r.title || r.place || llFmt(r.lat, r.lon)); } }));
  (D.scenery || []).forEach(sc => { if (isImg(sc.src)) { pool.push(sc.src); labels.set(sc.src, sc.cutText || sc.caption || llFmt(sc.lat, sc.lon)); } });
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const imgs = new Map();
  const getImg = src => { if (!imgs.has(src)) { const im = new Image(); im.decoding = 'async'; im.onload = () => draw(); im.src = src; imgs.set(src, im); } return imgs.get(src); };
  let poolI = 0;
  const nextPhoto = () => { if (!pool.length) return null; const src = pool[poolI % pool.length]; poolI++; getImg(pool[poolI % pool.length]); return src; };
  if (pool.length) getImg(pool[0]);
  if (document.fonts && document.fonts.load) document.fonts.load('400 16px "IBM Plex Mono"').then(() => draw(), () => {});   // ひとことの字が届いたら描き直す

  let W = 0, H = 0, dpr = 1;
  const shapes = [];   // 切り抜いた形(画面の幅・高さに対する割合で持つ。大きさが変わっても描き直せる)
  let pts = null, angle = -Math.PI / 4, snip = 0;

  function fillShape(p, k, src) {
    // 囲った形いっぱいに写真を出す(形の外枠に合わせて、はみ出す分は切る)
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    p.forEach(q => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
    const w = x1 - x0, h = y1 - y0, im = src && getImg(src);
    cctx.save(); cctx.globalAlpha = k;
    cctx.beginPath(); p.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.closePath(); cctx.clip();
    if (im && im.complete && im.naturalWidth) {
      const sc = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
      cctx.drawImage(im, x0 + (w - dw) / 2, y0 + (h - dh) / 2, dw, dh);
    } else { cctx.fillStyle = 'rgba(251,250,246,.3)'; cctx.fillRect(x0, y0, w, h); }
    cctx.restore();
  }
  function edgeShape(p) {
    cctx.save(); cctx.lineJoin = 'round'; cctx.lineCap = 'round';
    cctx.strokeStyle = 'rgba(255,255,255,.95)'; cctx.lineWidth = 1.2;
    cctx.beginPath(); p.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.closePath(); cctx.stroke();
    cctx.restore();
  }
  function labelShape(p, text, t0) {
    // 囲いの縁に沿った、形ごとにランダムな場所(t0 = 縁の上の位置 0〜1)の外側に、写っている場所のひとことを出す
    if (!text || p.length < 3) return;
    const fs = Math.round(Math.max(13, Math.min(18, W / 80)));
    cctx.save();
    // 文字の形は CSS の --cut-font・--cut-weight・--cut-ls で決める(kirie.css)
    const cs = getComputedStyle(hero), ff = cs.getPropertyValue('--cut-font').trim() || '"Zen Maru Gothic", sans-serif';
    cctx.font = `${cs.getPropertyValue('--cut-weight').trim() || 500} ${fs}px ${ff}`;
    if ('letterSpacing' in cctx) cctx.letterSpacing = cs.getPropertyValue('--cut-ls').trim() || '0.08em';
    const tw = cctx.measureText(text).width, top = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr-h')) || 75) + 8;
    // 縁の長さと、形の中心
    const seg = []; let len = 0, cx = 0, cy = 0;
    p.forEach((q, i) => { const r = p[(i + 1) % p.length], d = Math.hypot(r.x - q.x, r.y - q.y); seg.push(d); len += d; cx += q.x; cy += q.y; });
    cx /= p.length; cy /= p.length;
    const at = t => { let d = ((t % 1) + 1) % 1 * len; for (let i = 0; i < p.length; i++) { if (d <= seg[i] || i === p.length - 1) { const q = p[i], r = p[(i + 1) % p.length], k = seg[i] ? Math.min(1, d / seg[i]) : 0; return { x: q.x + (r.x - q.x) * k, y: q.y + (r.y - q.y) * k }; } d -= seg[i]; } return p[0]; };
    const place = t => {
      const q = at(t); let ux = q.x - cx, uy = q.y - cy; const m = Math.hypot(ux, uy) || 1; ux /= m; uy /= m;
      // 中心から外へ向かう向きに少し離し、文字の箱がその向きの外側に来るように置く
      const ax = q.x + ux * 10, ay = q.y + uy * 10;
      return { x: ax - tw * (1 - ux) / 2, y: ay - fs * (1 - uy) / 2 };
    };
    const fits = b => b.x >= 8 && b.x + tw <= W - 8 && b.y >= top && b.y + fs <= H - 8;
    let b = null;
    for (let k = 0; k < 12 && !b; k++) { const c = place(t0 + k * 0.083); if (fits(c)) b = c; }
    if (!b) { b = place(t0); b.x = Math.max(8, Math.min(b.x, W - tw - 8)); b.y = Math.max(top, Math.min(b.y, H - fs - 8)); }
    cctx.textBaseline = 'top'; cctx.fillStyle = '#fff';
    // 白い日本地図の上に重なっても読めるように、影を2回重ねる
    cctx.shadowColor = 'rgba(0,0,0,.55)'; cctx.shadowBlur = 8; cctx.shadowOffsetY = 1;
    cctx.fillText(text, b.x, b.y);
    cctx.shadowColor = 'rgba(0,0,0,.5)'; cctx.shadowBlur = 2; cctx.shadowOffsetY = 0;
    cctx.fillText(text, b.x, b.y);
    cctx.restore();
  }
  const toPx = sh => sh.map(q => ({ x: q.x * W, y: q.y * H }));
  // 切り抜いてから LIFE ミリ秒たつと、紙がはがれて下へ落ちていく(PEEL ミリ秒)
  const FADE = 450, LIFE = 8000, PEEL = 1600;
  const ease = (a, b, k) => Math.max(0, Math.min(1, (k - a) / (b - a)));
  function drawShape(sh, now) {
    const px = toPx(sh.pts), age = now - sh.born;
    let alpha = Math.min(1, age / FADE), lift = 0, fall = 0;
    const pk = (age - LIFE) / PEEL;   // 0〜1: はがれていく途中
    if (pk > 0) {
      if (reduce) alpha = Math.max(0, 1 - pk);
      else { lift = ease(0, .3, pk); fall = ease(.15, 1, pk); alpha = 1 - ease(.7, 1, pk); }
    }
    if (alpha <= 0) return;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    px.forEach(q => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
    cctx.save(); cctx.globalAlpha = alpha;
    if (lift > 0) {
      // 上の端から持ち上がる(下の端を軸に少し縮んで傾く) → 重さで加速しながら落ちる
      const cx = (x0 + x1) / 2, dir = sh.t < .5 ? -1 : 1, f = fall * fall;
      cctx.translate(cx + dir * f * 60, y1 + f * (H - y0 + 80));
      cctx.rotate(dir * (lift * .06 + f * .5));
      cctx.transform(1, 0, dir * lift * .12, 1 - lift * .1, 0, 0);
      cctx.translate(-cx, -y1);
      // 紙が浮いた分の影
      cctx.save(); cctx.shadowColor = `rgba(0,0,0,${.35 * lift})`; cctx.shadowBlur = 24 * lift; cctx.shadowOffsetY = 14 * lift;
      cctx.fillStyle = '#fff'; cctx.beginPath(); px.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.closePath(); cctx.fill(); cctx.restore();
    }
    fillShape(px, 1, sh.src); edgeShape(px); labelShape(px, labels.get(sh.src), sh.t);
    cctx.restore();
  }
  function draw() {
    const now = performance.now();
    for (let i = shapes.length - 1; i >= 0; i--) if (now - shapes[i].born > LIFE + PEEL) shapes.splice(i, 1);
    cctx.setTransform(1, 0, 0, 1, 0, 0); cctx.clearRect(0, 0, cut.width, cut.height); cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 新しい形ほど上に重ねる(前の形の線は、上の写真に隠れて交差しない)
    shapes.forEach(sh => drawShape(sh, now));
    // なぞっている途中の線
    if (pts && pts.length > 1) {
      cctx.save(); cctx.lineJoin = 'round'; cctx.lineCap = 'round';
      cctx.strokeStyle = 'rgba(255,255,255,.95)'; cctx.lineWidth = 1.2; cctx.setLineDash([5, 4]);
      cctx.beginPath(); pts.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.stroke();
      cctx.restore();
    }
    schedule(now);
  }
  // 動いている形(現れる途中・はがれる途中)があるあいだだけ描き続け、ないときは次にはがれ始める時まで待つ
  let raf = 0, timer = 0;
  function schedule(now) {
    if (raf || !shapes.length) return;
    clearTimeout(timer);
    const moving = shapes.some(sh => { const a = now - sh.born; return a < FADE || a > LIFE; });
    if (moving) { raf = requestAnimationFrame(() => { raf = 0; draw(); }); return; }
    const next = Math.min(...shapes.map(sh => sh.born + LIFE - now));
    timer = setTimeout(draw, Math.max(16, next));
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
  // 線分どうしの交点(なければ null)
  function cross(a, b, c, d) {
    const r = { x: b.x - a.x, y: b.y - a.y }, q = { x: d.x - c.x, y: d.y - c.y }, den = r.x * q.y - r.y * q.x;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c.x - a.x) * q.y - (c.y - a.y) * q.x) / den, u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
    return t > 0 && t < 1 && u > 0 && u < 1 ? { x: a.x + r.x * t, y: a.y + r.y * t } : null;
  }
  // 新しく引いた線が、それまでの線と交わったら、交わったところで輪を閉じて切り抜く(線がクロスしたまま残らない)
  function addPoint(p) {
    const n = pts.length, l = pts[n - 1];
    for (let i = 0; i < n - 2; i++) {
      const x = cross(pts[i], pts[i + 1], l, p);
      if (x) { const loop = [x].concat(pts.slice(i + 1)); pts = loop; finishCut(); return true; }
    }
    pts.push(p); return false;
  }
  // なぞり終えたとき、始点と終点を結ぶ線が途中の線と交わるなら、交わるところまでで閉じる
  function untangle(p) {
    const a = p[p.length - 1], b = p[0];
    for (let i = 1; i < p.length - 2; i++) { const x = cross(a, b, p[i], p[i + 1]); if (x) return [x].concat(p.slice(i + 1)); }
    return p;
  }
  const polyArea = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j].x + p[i].x) * (p[j].y - p[i].y); return Math.abs(a / 2); };
  function finishCut() {
    let p = pts; pts = null;
    if (p && p.length >= 6) p = untangle(p);
    if (!p || p.length < 4 || polyArea(p) < 900) { draw(); return; }
    // t: ひとことを出す縁の位置(はがれて落ちる向きにも使う) / born: 切り抜いた時刻
    shapes.push({ pts: p.map(q => ({ x: q.x / W, y: q.y / H })), src: nextPhoto(), t: Math.random(), born: performance.now() - (reduce ? FADE : 0) });
    draw();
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
        const a = Math.atan2(dy, dx); let d = a - angle; d = Math.atan2(Math.sin(d), Math.cos(d)); angle += d * .35;
        moveScissors(p, true);
        if (addPoint(p)) return;
        draw();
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
      if (addPoint(p)) return;
      draw();
      const s = pts[0];
      if (pts.length > 12 && Math.hypot(p.x - s.x, p.y - s.y) < 14) finishCut();
    }
  }, { passive: false });
  hero.addEventListener('touchend', () => { if (pts) finishCut(); });
  hero.addEventListener('touchcancel', () => { if (pts) finishCut(); });
  hero.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pts) hero.classList.remove('has-cursor'); });
  document.getElementById('heroReset').addEventListener('click', () => { shapes.length = 0; pts = null; draw(); });

  // 画面の高さ: 画面の一番上から下まで(ヘッダーは写真の上に重ねる)。スマホは下に少しだけ次の段をのぞかせ、そこを触ってスクロールできるようにする
  const header = document.querySelector('header');
  function fit() {
    const hh = header ? header.getBoundingClientRect().height : 62, narrow = innerWidth <= 760;
    document.documentElement.style.setProperty('--hdr-h', Math.round(hh) + 'px');
    hero.style.setProperty('--hero-h', Math.max(380, Math.round(innerHeight - (narrow ? 56 : 0))) + 'px');
  }
  // 写真の上にいる間は、ヘッダーを透明にして白い文字にする。写真を過ぎたら、いつもの紙の色に戻す
  const onHero = () => { const hh = header ? header.offsetHeight : 62; document.body.classList.toggle('over-hero', hero.getBoundingClientRect().bottom > hh + 110); };
  onHero(); addEventListener('scroll', onHero, { passive: true }); addEventListener('resize', onHero);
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
