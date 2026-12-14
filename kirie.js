/* =====================================================================
   野帳 — 切り絵版(試作)
   ・ハサミで紙を切り抜くと、下から旅先の景色が出てくる
   ・切り絵の山並みがスクロールでずれる
   ・記録が紙を貼るように出てくる
   ===================================================================== */
(() => {
  const hero = document.getElementById('cutHero');
  if (!hero) return;
  const photoEl = document.getElementById('chPhoto');
  const paper = document.getElementById('chPaper'), pctx = paper.getContext('2d');
  const cut = document.getElementById('chCut'), cctx = cut.getContext('2d');
  const scissors = document.getElementById('scissors');
  const bladeA = scissors.querySelector('.blade.a'), bladeB = scissors.querySelector('.blade.b');
  const caption = document.getElementById('chCaption');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 下に敷く景色(公開データの写真から選ぶ) ---------- */
  const D = window.FIELDNOTES_PINNED || {};
  const shots = [];
  (D.scenery || []).forEach(s => { if (s.src && !/\.(mp4|mov|webm)$/i.test(s.src)) shots.push({ src: s.src, place: s.caption || '道中の景色', link: 'map.html' }); });
  (D.records || []).forEach(r => {
    const ps = (r.photos && r.photos.length ? r.photos : (r.photo ? [r.photo] : [])).filter(p => typeof p === 'string' && !/\.(mp4|mov|webm)$/i.test(p));
    // 地点に登録した写真は、1枚目だけでなく全部を候補にする
    ps.forEach(p => shots.push({ src: p, place: r.title || r.place || '', title: r.place && r.place !== r.title ? r.place : '', link: 'map.html#r=' + encodeURIComponent(r.id) }));
  });
  // 景色と地点の写真を混ぜて並べ替え、「別の景色にする」で順にめくる（一巡するまで同じ写真は出ない）
  for (let i = shots.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [shots[i], shots[j]] = [shots[j], shots[i]]; }
  let shotIdx = shots.length ? 0 : -1;
  function showShot() {
    hero.classList.remove('opened');
    if (shotIdx < 0) { photoEl.style.background = 'linear-gradient(160deg,#2C7A78,#454F79)'; return; }
    const s = shots[shotIdx];
    photoEl.style.backgroundImage = 'url("' + s.src + '")';
    caption.querySelector('.t').textContent = s.place + (s.title && s.title !== s.place ? ' — ' + s.title : '');
    caption.querySelector('a').href = s.link;
  }

  /* ---------- 紙 ---------- */
  let W = 0, H = 0, dpr = 1, tex = null;
  function makeTexture() {
    // 和紙のような繊維の入った紙を、一度だけ作っておく(切り抜いた破片にも使う)
    const t = document.createElement('canvas'); t.width = W * dpr; t.height = H * dpr;
    const c = t.getContext('2d'); c.scale(dpr, dpr);
    c.fillStyle = '#F4EFE4'; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W * .5, H * .45, Math.min(W, H) * .2, W * .5, H * .5, Math.max(W, H) * .75);
    g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(120,100,70,.10)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const n = Math.round(W * H / 260);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * W, y = Math.random() * H, l = 4 + Math.random() * 16, a = Math.random() * Math.PI * 2;
      c.strokeStyle = Math.random() < .5 ? 'rgba(140,120,90,.10)' : 'rgba(255,255,255,.35)';
      c.lineWidth = .5 + Math.random() * .6;
      c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a + .6) * l * .6, y + Math.sin(a + .6) * l * .6, x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
    return t;
  }
  function drawPrint(c) {
    // 紙に刷ってある文字。切り抜くと文字ごと落ちる
    const s = Math.min(W / 1200, H / 760, 1.2);
    const x = Math.max(28, W * .07);
    c.fillStyle = '#1F5957';
    c.font = `500 ${Math.round(13 * Math.max(s, .8))}px "Zen Kaku Gothic New", sans-serif`;
    c.fillText('KIRIE FIELDNOTES  —  切り絵の野帳', x, H * .2);
    c.fillStyle = '#282722';
    c.font = `500 ${Math.round(46 * Math.max(s, .62))}px "Shippori Mincho", serif`;
    c.fillText('この紙の下に、', x, H * .2 + 64 * Math.max(s, .62));
    c.fillText('旅先の景色があります。', x, H * .2 + 128 * Math.max(s, .62));
    c.fillStyle = '#5C594F';
    c.font = `400 ${Math.round(15 * Math.max(s, .8))}px "Zen Kaku Gothic New", sans-serif`;
    const y0 = H * .2 + 128 * Math.max(s, .62) + 52;
    c.fillText('ドラッグして、ハサミで紙を切り抜いてください。', x, y0);
    c.fillText('ぐるっと囲むと、その下に旅先の景色が見えてきます。', x, y0 + 26);
    // 切り取り線のお手本(点線の丸)
    const r = Math.min(W, H) * .17, cx = W * .7, cy = H * .45;
    c.save(); c.setLineDash([7, 7]); c.strokeStyle = 'rgba(31,89,87,.55)'; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(cx, cy, r * 1.25, r, -.12, 0, Math.PI * 2); c.stroke(); c.restore();
    c.save(); c.translate(cx + r * 1.25 + 6, cy - 10); c.rotate(-.12);
    c.fillStyle = 'rgba(31,89,87,.8)'; c.font = `400 ${Math.round(12 * Math.max(s, .85))}px "Zen Kaku Gothic New", sans-serif`;
    c.fillText('✂ きりとり線', 0, 0); c.restore();
  }
  function resetPaper() {
    pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.globalCompositeOperation = 'source-over';
    pctx.clearRect(0, 0, paper.width, paper.height);
    pctx.drawImage(tex, 0, 0);
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPrint(pctx);
    cctx.setTransform(1, 0, 0, 1, 0, 0); cctx.clearRect(0, 0, cut.width, cut.height); cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hero.classList.remove('opened');
  }
  function resize() {
    const r = hero.getBoundingClientRect();
    if (Math.round(r.width) === W && Math.round(r.height) === H) return;
    W = Math.round(r.width); H = Math.round(r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [paper, cut]) { c.width = W * dpr; c.height = H * dpr; }
    tex = makeTexture();
    resetPaper();
  }

  /* ---------- 切る ---------- */
  let pts = null, angle = -Math.PI / 4, snip = 0, lastMove = 0;
  const local = e => { const r = hero.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function moveScissors(p, moving) {
    scissors.style.transform = `translate(${p.x}px,${p.y}px) rotate(${angle}rad)`;
    if (moving) snip += .55;
    const open = moving || !pts ? 14 * (0.5 + 0.5 * Math.cos(snip)) + 2 : 16;
    bladeA.style.transform = `rotate(${-open}deg)`; bladeB.style.transform = `rotate(${open}deg)`;
  }
  function drawCutLine() {
    cctx.clearRect(0, 0, W, H);
    if (!pts || pts.length < 2) return;
    cctx.lineJoin = 'round'; cctx.lineCap = 'round';
    // 切れ目: 暗い線と、そのわきの白いめくれ
    cctx.strokeStyle = 'rgba(255,255,255,.9)'; cctx.lineWidth = 2.4;
    cctx.beginPath(); pts.forEach((q, i) => i ? cctx.lineTo(q.x + .8, q.y + .8) : cctx.moveTo(q.x + .8, q.y + .8)); cctx.stroke();
    cctx.strokeStyle = 'rgba(40,39,34,.85)'; cctx.lineWidth = 1.2;
    cctx.beginPath(); pts.forEach((q, i) => i ? cctx.lineTo(q.x, q.y) : cctx.moveTo(q.x, q.y)); cctx.stroke();
    // 始点の目印(ここまで戻ると切り抜ける)
    const s = pts[0]; cctx.fillStyle = 'rgba(44,122,120,.9)';
    cctx.beginPath(); cctx.arc(s.x, s.y, 4, 0, Math.PI * 2); cctx.fill();
  }
  function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j].x + p[i].x) * (p[j].y - p[i].y); return Math.abs(a / 2); }

  function dropPiece(p) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    p.forEach(q => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; x1 = Math.ceil(x1) + 2; y1 = Math.ceil(y1) + 2;
    const w = x1 - x0, h = y1 - y0;
    // 破片: 今の紙(刷った文字や、前に切った穴も含む)を、切った形で写しとる
    const pc = document.createElement('canvas'); pc.width = w * dpr; pc.height = h * dpr;
    pc.style.cssText = `position:absolute;left:${x0}px;top:${y0}px;width:${w}px;height:${h}px;z-index:3;pointer-events:none;` +
      'filter:drop-shadow(3px 6px 6px rgba(0,0,0,.4));will-change:transform;transform-origin:50% 50%;';
    const c = pc.getContext('2d'); c.scale(dpr, dpr);
    c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q.x - x0, q.y - y0) : c.moveTo(q.x - x0, q.y - y0)); c.closePath(); c.clip();
    c.drawImage(paper, x0 * dpr, y0 * dpr, w * dpr, h * dpr, 0, 0, w, h);
    hero.appendChild(pc);
    // 紙から切り抜く
    pctx.save(); pctx.globalCompositeOperation = 'destination-out';
    pctx.beginPath(); p.forEach((q, i) => i ? pctx.lineTo(q.x, q.y) : pctx.moveTo(q.x, q.y)); pctx.closePath(); pctx.fill();
    pctx.restore();
    // ひらひら落ちる
    if (reduce) { pc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).onfinish = () => pc.remove(); return; }
    let vx = (Math.random() - .5) * 2.2, vy = -2.5 - Math.random() * 2, rot = 0, vr = (Math.random() - .5) * 4, tx = 0, ty = 0, t = 0, sc = 1;
    const step = () => {
      t++; vy += .32; vx *= .99; tx += vx + Math.sin(t / 9) * .9; ty += vy; rot += vr; sc = Math.max(.75, sc - .002);
      pc.style.transform = `translate(${tx}px,${ty}px) rotate(${rot}deg) scale(${sc})`;
      if (y0 + ty < H + 80 && t < 400) requestAnimationFrame(step); else pc.remove();
    };
    requestAnimationFrame(step);
  }
  function revealedRatio() {
    const s = document.createElement('canvas'); s.width = 48; s.height = 30;
    const c = s.getContext('2d'); c.drawImage(paper, 0, 0, 48, 30);
    const d = c.getImageData(0, 0, 48, 30).data; let holes = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 128) holes++;
    return holes / (48 * 30);
  }
  function finishCut() {
    const p = pts; pts = null; drawCutLine();
    if (!p || p.length < 6) return;
    if (polyArea(p) < 900) {
      // 小さすぎるときは、紙に切れ目だけ残す
      pctx.save(); pctx.strokeStyle = 'rgba(40,39,34,.35)'; pctx.lineWidth = 1; pctx.lineCap = 'round';
      pctx.beginPath(); p.forEach((q, i) => i ? pctx.lineTo(q.x, q.y) : pctx.moveTo(q.x, q.y)); pctx.stroke(); pctx.restore();
      return;
    }
    dropPiece(p);
    // ある程度の大きさの穴が開いたら、景色の名前を出す
    if (polyArea(p) > W * H * .02 || revealedRatio() > .06) hero.classList.add('opened');
  }

  hero.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('.ch-ui, .ch-caption')) return;
    hero.setPointerCapture(e.pointerId);
    pts = [local(e)]; drawCutLine();
  });
  hero.addEventListener('pointermove', e => {
    const p = local(e);
    if (e.pointerType === 'mouse') hero.classList.add('has-cursor');
    if (pts) {
      const l = pts[pts.length - 1], dx = p.x - l.x, dy = p.y - l.y;
      if (dx * dx + dy * dy > 16) {
        pts.push(p);
        const a = Math.atan2(dy, dx); let d = a - angle; d = Math.atan2(Math.sin(d), Math.cos(d)); angle += d * .35;
        drawCutLine(); moveScissors(p, true); lastMove = performance.now();
        // 始点に戻ってきたら、そこで切り抜く
        const s = pts[0];
        if (pts.length > 12 && Math.hypot(p.x - s.x, p.y - s.y) < 14) finishCut();
        return;
      }
    }
    moveScissors(p, false);
  });
  const end = () => { if (pts) finishCut(); };
  hero.addEventListener('pointerup', end);
  hero.addEventListener('pointercancel', end);
  hero.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pts) hero.classList.remove('has-cursor'); });

  document.getElementById('chNext').addEventListener('click', () => {
    if (shots.length) shotIdx = (shotIdx + 1) % shots.length;
    showShot(); resetPaper();
  });

  /* ---------- 切り絵の山並み ---------- */
  const hills = document.getElementById('chHills');
  const layers = [
    { fill: '#454F79', base: .38, amp: .22, n: 5, trees: 0, k: .35 },
    { fill: '#2C7A78', base: .55, amp: .16, n: 7, trees: 7, k: .22 },
    { fill: '#1F5957', base: .72, amp: .1, n: 9, trees: 12, k: .12 },
    { fill: '#FBFAF6', base: .9, amp: .05, n: 12, trees: 0, k: 0 }
  ];
  function rnd(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function buildHills() {
    const w = 1000, h = 200; hills.setAttribute('viewBox', `0 0 ${w} ${h}`); hills.setAttribute('preserveAspectRatio', 'none');
    hills.innerHTML = '';
    layers.forEach((L, li) => {
      const r = rnd(97 + li * 31);
      let d = `M0,${h} L0,${(L.base + (r() - .5) * L.amp) * h}`;
      const step = w / L.n; const tops = [];
      for (let i = 1; i <= L.n; i++) {
        const x = i * step, y = (L.base - r() * L.amp) * h, cx = x - step / 2, cy = (L.base - L.amp * (.6 + r())) * h;
        d += ` Q${cx.toFixed(1)},${cy.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`; tops.push([cx, (cy + y) / 2]);
      }
      d += ` L${w},${h} Z`;
      // 杉の木(三角を重ねた、切り絵らしい形)
      for (let i = 0; i < L.trees; i++) {
        const t = tops[Math.floor(r() * tops.length)], x = t[0] + (r() - .5) * step * .8, y = t[1] + 6, s = 8 + r() * 10;
        for (let k = 0; k < 3; k++) { const yy = y - k * s * .55, ww = s * (1 - k * .25); d += ` M${(x - ww / 2).toFixed(1)},${yy.toFixed(1)} L${x.toFixed(1)},${(yy - s * .9).toFixed(1)} L${(x + ww / 2).toFixed(1)},${yy.toFixed(1)} Z`; }
      }
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d); path.setAttribute('fill', L.fill); path.dataset.k = L.k;
      hills.appendChild(path);
    });
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false; const y = Math.min(window.scrollY, H);
      hills.querySelectorAll('path').forEach(p => { p.style.transform = `translateY(${(-y * +p.dataset.k * .5).toFixed(1)}px)`; });
    });
  }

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

  /* ---------- はじめる ---------- */
  buildHills(); showShot();
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { W = H = 0; resize(); });
  resize(); watch();
  window.addEventListener('resize', () => { W = H = 0; resize(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  moveScissors({ x: -100, y: -100 }, false);
})();
