// 十種「每公里配速長條＋小地圖」設計。座標：寬 1080 的設計空間，可用區 x 84–996、y 1440–1840。
// c = { g, t 配色, num(s,x,y,px,o), zh(s,x,y,px,o), rows, path(box), cells(box, fn), total, totalLabel, avg, km, credit }
// 每一列用 c.cells 畫：座標原點是該列左上角，fn 收到可用列寬 W，公里數多時自動分欄並等比縮小。
const TAU = Math.PI * 2;
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, Math.max(0, w), h, Math.min(r, h / 2, Math.max(0, w) / 2)); };
/** pts 內的 null 代表中斷（隱私隱藏區段） */
const line = (g, pts, col, w, dash) => { g.save(); g.lineJoin = g.lineCap = 'round'; if (dash) g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let on = false; for (const q of pts) { if (!q) { on = false; continue; } g[on ? 'lineTo' : 'moveTo'](...q); on = true; } g.stroke(); g.restore(); };
const dot = (g, p, r, fill, stroke, w = 4) => { if (!p) return; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fillStyle = fill; g.fill(); if (stroke) { g.lineWidth = w; g.strokeStyle = stroke; g.stroke(); } };
const shadow = (g, a, b, y, fn) => { g.save(); g.shadowColor = a; g.shadowBlur = b; g.shadowOffsetY = y; fn(); g.restore(); };
const poly = (g, a, f) => { g.beginPath(); a.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); g.fillStyle = f; g.fill(); };
const shade = (h, k) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const map = (c, box, { base, run, w = 7, head = '#fff' } = {}) => { const m = c.path(box); line(c.g, m.all, base, w); line(c.g, m.done, run, w + 1); dot(c.g, m.at, w + 4, head, run, 5); return m; };
const totals = (c, y, col, sub) => { c.zh(`${c.totalLabel} ${c.total}`, 84, y, 34, { col }); c.credits(996, y - 2, sub); };
const Y = 1440;

export const PANELS = [
  { id: 'lanes', name: '跑道', note: '每公里一條跑道，圓點衝向終點線', draw(c) {
    const { g, t } = c, x = 84, w = 912, h = 318, mw = 250, red = t.band || t.track;
    g.save(); rr(g, x, Y, w, h, 24); g.clip(); g.fillStyle = red; g.fillRect(x, Y, w, h); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x, Y, mw, h);
    c.cells({ x: x + mw, y: Y, w: w - mw, h, pitch: 53, fixed: 232 }, (r, W, i) => { const bx = 74, bw = W - 232, L = bw * r.len * r.q, cy = 26.5;
      if (i) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, -1, W, 2); }
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { g.fillStyle = (a + b) % 2 ? '#fff' : '#1d1e20'; g.fillRect(bx + bw + b * 9, a * 26.5, 9, 26.5); }
      c.num(r.label, bx - 18, cy + 11, r.tail ? 24 : 32, { al: 'right', col: '#fff' });
      if (L > 2) { const gr = g.createLinearGradient(bx, 0, bx + L, 0); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, r.best ? '#fff' : 'rgba(255,255,255,.72)'); g.fillStyle = gr; rr(g, bx, cy - 11, L, 22, 11); g.fill(); dot(g, [bx + L - 11, cy], 13, r.best ? '#1d1e20' : '#fff', r.best ? '#fff' : null, 4); }
      if (r.done) c.num(r.pace, W - 24, cy + 12, 34, { al: 'right', col: '#fff' }); });
    map(c, [x + 28, Y + 28, mw - 56, h - 56], { base: 'rgba(255,255,255,.35)', run: '#fff', head: '#1d1e20' }); g.restore();
    totals(c, Y + h + 52, t.ink, t.sub); } },

  { id: 'bib', name: '號碼布', note: '比賽號碼布：別針、撕線，路線印在左側', draw(c) {
    const { g, t } = c, x = 84, w = 912, h = 352, k = '#1d1e20', hot = t.band || t.track;
    shadow(g, 'rgba(0,0,0,.22)', 26, 10, () => { rr(g, x, Y - 4, w, h, 16); g.fillStyle = '#fff'; g.fill(); });
    g.save(); rr(g, x, Y - 4, w, h, 16); g.clip(); g.fillStyle = hot; g.fillRect(x, Y - 4, w, 58); g.restore();
    c.zh('每公里配速', x + 62, Y + 37, 30, { col: '#fff' }); c.num(`AVG ${c.avg}`, x + w - 62, Y + 38, 34, { al: 'right', col: '#fff' });
    for (const [a, b] of [[x + 28, Y + 24], [x + w - 28, Y + 24], [x + 28, Y + h - 30], [x + w - 28, Y + h - 30]]) { dot(g, [a, b], 9, '#d8d8d2', '#9a9a94', 2); line(g, [[a - 15, b + 7], [a + 15, b - 7]], '#77787a', 3.5); }
    line(g, [[x + 292, Y + 66], [x + 292, Y + h - 16]], '#a9a9a2', 3, [4, 10]); map(c, [x + 54, Y + 80, 190, 200], { base: '#d9d9d3', run: k, head: hot });
    c.cells({ x: x + 308, y: Y + 62, w: w - 360, h: 276, pitch: 45, fixed: 174 }, (r, W) => { const bx = 64, bw = W - 174, cy = 22.5;
      c.num(r.label, bx - 14, cy + 13, r.tail ? 26 : 38, { al: 'right', col: r.best ? hot : k });
      g.fillStyle = '#efefea'; g.fillRect(bx, cy - 15, bw, 30); g.fillStyle = r.best ? hot : k; g.globalAlpha = r.tail ? .55 : 1; g.fillRect(bx, cy - 15, bw * r.len * r.q, 30); g.globalAlpha = 1;
      if (r.done) c.num(r.pace, W, cy + 13, 36, { al: 'right', col: r.best ? hot : k }); });
    totals(c, Y + h + 44, t.ink, t.sub); } },

  { id: 'towers', name: '立體樓塊', note: '長條是一排橫躺的大樓，小地圖是迷你沙盤', draw(c) {
    const { g, t } = c, prism = (x, y, w, h, d, col) => { if (w < 1) return; poly(g, [[x + d, y + h + 4], [x + w + d, y + h + 4], [x + w + d + 14, y + h - d + 10], [x + w, y + h]], 'rgba(0,0,0,.10)'); poly(g, [[x, y], [x + d, y - d], [x + w + d, y - d], [x + w, y]], shade(col, 1.14)); poly(g, [[x + w, y], [x + w + d, y - d], [x + w + d, y + h - d], [x + w, y + h]], shade(col, .68)); poly(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], shade(col, .92)); };
    const my = Y + 40, N = 290, D = 30, iso = (q) => q && [84 + 150 + (q[0] - q[1]) * .5, my + 18 + (q[0] + q[1]) * .29], s = [[0, 0], [N, 0], [N, N], [0, N]].map(iso), dn = (q) => [q[0], q[1] + D];
    poly(g, [s[3], s[2], dn(s[2]), dn(s[3])], t.slab); poly(g, [s[2], s[1], dn(s[1]), dn(s[2])], shade(t.slab, .78)); poly(g, s, t.mode === 3 ? t.ground : shade(t.rim, 1.04));
    const m = c.path([34, 34, N - 68, N - 68]); line(g, m.all.map(iso).map((q) => q && [q[0], q[1] + 5]), 'rgba(0,0,0,.14)', 8); line(g, m.done.map(iso), t.track, 9); dot(g, iso(m.at), 12, '#fff', t.track, 6);
    const body = t.body || (t.id === 'paper' ? '#a4a5a6' : t.id === 'clay' ? '#ff9fa8' : '#b99f80');
    c.cells({ x: 406, y: Y + 6, w: 590, h: 336, pitch: 56, fixed: 218 }, (r, W) => { const bx = 78, bw = W - 218, y = 20;
      c.num(r.label, bx - 18, y + 25, r.tail ? 28 : 42, { al: 'right', col: t.ink }); g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(bx, y + 25, bw, 4);
      prism(bx, y, bw * r.len * r.q, 27, 15, r.best ? t.track : r.tail ? shade2(body) : body); if (r.done) c.num(r.pace, W, y + 27, 40, { al: 'right', col: r.best ? t.track : t.ink }); });
    totals(c, Y + 394, t.ink, t.sub); } },

  { id: 'receipt', name: '收據', note: '跑步結帳單：點線、鋸齒紙邊，地圖像印章', draw(c) {
    const { g, t } = c, pen = t.dark ? '#3a332c' : t.ink, hot = t.band || t.track, x = 84, w = 912, h = 372, z = 19, y = Y - 8;
    shadow(g, 'rgba(70,45,20,.28)', 22, 8, () => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < w / z; i++) { g.lineTo(x + (i + .5) * z, y - 10); g.lineTo(x + (i + 1) * z, y); } g.lineTo(x + w, y + h); for (let i = Math.floor(w / z); i > 0; i--) { g.lineTo(x + (i - .5) * z, y + h + 10); g.lineTo(x + (i - 1) * z, y + h); } g.closePath(); g.fillStyle = '#fffdf6'; g.fill(); });
    const rx = x + 604;
    c.cells({ x: x + 10, y: y + 20, w: 568, h: 248, pitch: 41, fixed: 196 }, (r, W) => { const bx = 68, bw = W - 196, cy = 20, n = Math.max(12, Math.round(bw / 9)), p = bw / n, on = Math.round(n * r.len * r.q);
      c.num(r.label, bx - 14, cy + 12, r.tail ? 26 : 34, { al: 'right', col: pen }); g.fillStyle = r.best ? hot : pen; g.globalAlpha = r.tail ? .5 : .88; for (let k = 0; k < on; k++) g.fillRect(bx + k * p, cy - 13, p - 3, 26); g.globalAlpha = .5; for (let k = on; k < n; k += 2) g.fillRect(bx + k * p + 3, cy + 8, 3, 3); g.globalAlpha = 1;
      if (r.done) c.num(r.pace, W, cy + 13, 36, { al: 'right', col: r.best ? hot : pen }); });
    line(g, [[x + 24, y + 282], [rx - 26, y + 282]], pen, 2.5, [2, 9]); c.zh(c.totalLabel, x + 32, y + 340, 34, { col: pen }); c.num(c.total, rx - 26, y + 344, 56, { al: 'right', col: pen }); line(g, [[rx, y + 22], [rx, y + h - 22]], pen, 2.5, [2, 9]);
    g.save(); g.translate(x + 760, y + 178); g.rotate(-.06); g.strokeStyle = hot; g.lineWidth = 6; rr(g, -124, -122, 248, 244, 18); g.stroke(); g.lineWidth = 2.5; rr(g, -113, -111, 226, 222, 11); g.stroke(); map(c, [-92, -98, 184, 150], { base: hot + '40', run: hot, head: '#fffdf6' }); c.num(`${c.km} KM`, 0, 94, 40, { al: 'center', col: hot }); g.restore();
    c.credits(996, y + h + 46, t.sub); } },

  { id: 'ruler', name: '刻度尺', note: '細線加圓點，虛線標出最快配速', draw(c) {
    const { g, t } = c, h = 306, y = Y + 18, x = 84, w = 268, faint = t.ink + '40';
    c.cells({ x: 372, y: y + 28, w: 624, h: 288, pitch: 48, fixed: 224, top(W) { const bx = 58, bw = W - 224; line(g, [[bx, -28], [bx + bw, -28]], t.ink, 3); for (let i = 0; i <= 40; i++) { const b = i % 10 === 0; line(g, [[bx + bw * i / 40, -28], [bx + bw * i / 40, b ? -8 : i % 5 ? -20 : -14]], t.ink, b ? 3 : 1.6); } } }, (r, W) => { const bx = 58, bw = W - 224, cy = 24, L = bw * r.len * r.q, col = r.best ? t.track : t.ink;
      line(g, [[bx, cy], [bx + bw, cy]], faint, 2, [2, 9]); line(g, [[bx + bw, 2], [bx + bw, 46]], t.track, 3, [10, 8]); if (L > 1) { line(g, [[bx, cy], [bx + L, cy]], col, r.best ? 8 : 5); dot(g, [bx + L, cy], r.best ? 15 : 11, r.tail ? t.bg[1] : col, col, 4); }
      c.num(r.label, bx - 20, cy + 13, r.tail ? 26 : 38, { al: 'right', col }); if (r.done) c.num(r.pace, W, cy + 13, 38, { al: 'right', col }); });
    g.strokeStyle = t.ink + '38'; g.lineWidth = 1.5; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(x + i * w / 8, y); g.lineTo(x + i * w / 8, y + h); g.moveTo(x, y + i * h / 8); g.lineTo(x + w, y + i * h / 8); g.stroke(); }
    g.strokeStyle = t.ink; g.lineWidth = 3; g.strokeRect(x, y, w, h); const m = map(c, [x + 30, y + 40, w - 60, h - 80], { base: t.ink + '4d', run: t.track, w: 6 }); m.marks.forEach((q) => q.done && dot(g, q.at, 6, t.ink));
    totals(c, y + h + 64, t.ink, t.sub); } },

  { id: 'marker', name: '麥克筆', note: '手塗筆觸長條，最快的一公里圈起來', draw(c) {
    const { g, t } = c, cols = t.set || ['#6f9f98', '#e0a13a', '#7c9a52', '#c9785a', '#6b8fb3', '#a98bb0'];
    c.cells({ x: 378, y: Y + 2, w: 618, h: 336, pitch: 56, fixed: 224 }, (r, W, i) => { const bx = 80, bw = W - 224, cy = 28, L = bw * r.len * r.q, q = rng(i * 77 + 5);
      c.num(r.label, bx - 20, cy + 15, r.tail ? 30 : 46, { al: 'right', col: t.ink });
      if (L > 16) { g.save(); g.globalCompositeOperation = c.cut || t.dark ? 'source-over' : 'multiply'; for (let k = 0; k < 4; k++) { const o = -14 + k * 9.5; line(g, Array.from({ length: 7 }, (_, j) => [bx + 6 + (L - 12 - q() * 14) * j / 6, cy + o + (q() - .5) * 4]), r.best ? t.track : cols[i % 6], 13); g.globalAlpha = .55; } g.restore(); }
      if (r.done) { c.num(r.pace, W, cy + 16, 44, { al: 'right', col: r.best ? t.track : t.ink }); if (r.best) { g.save(); g.strokeStyle = t.track; g.lineWidth = 4; g.beginPath(); g.ellipse(W - 42, cy + 1, 58, 29, -.06, .4, TAU + .1); g.stroke(); g.restore(); } } });
    const m = c.path([104, Y + 50, 250, 230]), wob = (a, s) => { const q = rng(s), e = Math.max(1, Math.round(a.length / 45)); return a.filter((p, i) => !p || i % e === 0 || i === a.length - 1).map((p) => p && [p[0] + (q() - .5) * 6, p[1] + (q() - .5) * 6]); };
    line(g, wob(m.all, 3), t.ink + '66', 4, [3, 11]); line(g, wob(m.done, 9), t.track, 9);
    const s0 = m.all.find(Boolean); if (s0) { const [sx, sy] = s0; line(g, [[sx, sy], [sx, sy - 54]], t.ink, 4); g.beginPath(); g.moveTo(sx, sy - 54); g.lineTo(sx + 34, sy - 43); g.lineTo(sx, sy - 31); g.closePath(); g.fillStyle = '#e0a13a'; g.fill(); g.strokeStyle = t.ink; g.lineWidth = 3; g.stroke(); } dot(g, m.at, 12, '#fff8e6', t.track, 6);
    totals(c, Y + 394, t.ink, t.sub); } },

  { id: 'pill', name: '膠囊', note: '圓潤膠囊長條，配速寫在裡面', draw(c) {
    const { g, t } = c, cols = t.set || ['#ff9fa8', '#ffbe7a', '#7fd0ac', '#8fb2f2', '#c59bf0', '#ffb3cf'];
    shadow(g, 'rgba(90,60,70,.28)', 26, 10, () => dot(g, [224, Y + 156], 142, '#fff')); dot(g, [224, Y + 156], 124, t.bg[2]); map(c, [144, Y + 76, 160, 160], { base: t.ink + '30', run: t.track, w: 9 });
    c.cells({ x: 376, y: Y - 3, w: 620, h: 324, pitch: 54, fixed: 64, min: 200 }, (r, W, i) => { const bx = 64, bw = W - 64, y = 5, L = Math.max(44, bw * r.len * r.q); c.num(r.label, bx - 16, y + 34, r.tail ? 28 : 38, { al: 'right', col: t.ink });
      rr(g, bx, y, bw, 44, 22); g.fillStyle = t.dark ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.75)'; g.fill(); if (r.q <= 0) return;
      rr(g, bx, y, L, 44, 22); g.fillStyle = r.best ? t.track : cols[i % 6]; g.fill(); rr(g, bx + 14, y + 7, L - 28, 9, 5); g.fillStyle = 'rgba(255,255,255,.38)'; g.fill();
      if (r.done && L < 130) c.num(r.pace, bx + L + 8, y + 35, 38, { col: '#3d2c45', flat: 1 }); else if (r.done) c.num(r.pace, bx + L - 22, y + 35, 38, { al: 'right', col: r.best && !t.dark ? '#fff' : '#3d2c45', flat: 1 }); });
    totals(c, Y + 384, t.ink, t.sub); } },

  { id: 'blocks', name: '方塊格', note: '一格一格堆出來的長條，地圖是像素點陣', draw(c) {
    const { g, t } = c, cell = (x, y, w, col) => { rr(g, x, y, w, w, w * .24); g.fillStyle = col; g.fill(); }, body = t.body || (t.id === 'paper' ? '#55565a' : t.id === 'sketch' ? '#6f9f98' : t.num);
    c.cells({ x: 378, y: Y - 2, w: 618, h: 312, pitch: 52, fixed: 188 }, (r, W) => { const bx = 74, bw = W - 188, n = Math.max(6, Math.round(bw / 21.5)), p = bw / n, cy = 26, on = n * r.len * r.q, w = Math.min(p - 2.5, 24); c.num(r.label, bx - 18, cy + 13, r.tail ? 26 : 38, { al: 'right', col: t.ink });
      for (let k = 0; k < n; k++) { cell(bx + k * p, cy - w / 2, w, t.ink + '1f'); const f = Math.min(1, on - k); if (f > 0) { g.save(); g.beginPath(); g.rect(bx + k * p, cy - 20, w * f, 40); g.clip(); g.globalAlpha = r.tail ? .55 : 1; cell(bx + k * p, cy - w / 2, w, r.best ? t.track : body); g.restore(); } }
      if (r.done) c.num(r.pace, W, cy + 13, 38, { al: 'right', col: r.best ? t.track : t.ink }); });
    const N = 15, k = 286 / N, m = c.path([0, 0, N - 1, N - 1]), key = (q) => q && `${Math.round(q[0])},${Math.round(q[1])}`, all = new Set(m.all.map(key)), dn = new Set(m.done.map(key)), at = key(m.at);
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const q = `${a},${b}`; cell(84 + a * k, Y + 8 + b * k, k - 3, q === at ? '#ffffff' : dn.has(q) ? t.track : all.has(q) ? t.track + '48' : t.dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.62)'); if (q === at) { g.strokeStyle = t.track; g.lineWidth = 4; g.stroke(); } }
    totals(c, Y + 378, t.ink, t.sub); } },

  { id: 'tape', name: '紙膠帶', note: '手帳風：花紋紙膠帶長條，地圖是拍立得', draw(c) {
    const { g, t } = c, cols = t.set || ['#ff9fa8', '#ffcf7d', '#8fd8b6', '#9dbdf5', '#cfa8f2', '#ffb9d2'];
    const tape = (x, y, w, h, col, seed, pat) => { if (w < 10) return; const q = rng(seed * 313 + 7), P = [[x, y], [x + w, y]]; for (let i = 1; i < 6; i++) P.push([x + w - (i % 2 ? 7 : 0) - q() * 3, y + h * i / 6]); P.push([x + w, y + h], [x, y + h]); for (let i = 5; i > 0; i--) P.push([x + (i % 2 ? 7 : 0) + q() * 3, y + h * i / 6]); g.save(); poly(g, P, col); g.clip(); g.fillStyle = g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 7;
      if (pat === 0) for (let k = -h; k < w; k += 24) { g.beginPath(); g.moveTo(x + k, y + h); g.lineTo(x + k + h, y); g.stroke(); } if (pat === 1) for (let k = 10; k < w; k += 22) for (const v of [.3, .72]) { g.beginPath(); g.arc(x + k + (v > .5 ? 11 : 0), y + h * v, 4.5, 0, TAU); g.fill(); } if (pat === 2) for (const v of [.22, .7]) g.fillRect(x, y + h * v, w, 5); g.restore(); };
    c.cells({ x: 382, y: Y, w: 614, h: 336, pitch: 56, fixed: 214 }, (r, W, i) => { const bx = 78, bw = W - 214, cy = 28; c.num(r.label, bx - 18, cy + 15, r.tail ? 30 : 46, { al: 'right', col: t.ink }); g.save(); g.translate(bx, cy); g.rotate(((i * 37) % 5 - 2) * .0035); tape(0, -19, bw * r.len * r.q, 38, r.best ? t.track : cols[i % 6], i + 1, i % 3); g.restore(); if (r.done) c.num(r.pace, W, cy + 16, 44, { al: 'right', col: r.best ? t.track : t.ink }); });
    g.save(); g.translate(224, Y + 168); g.rotate(-.05); shadow(g, 'rgba(90,60,70,.3)', 22, 8, () => { g.fillStyle = '#fff'; g.fillRect(-130, -150, 260, 306); }); g.fillStyle = t.bg[2]; g.fillRect(-112, -132, 224, 216); map(c, [-86, -106, 172, 164], { base: t.ink + '38', run: t.track, w: 8 }); c.num(`${c.km} km`, 0, 133, 42, { al: 'center', col: t.dark ? '#3a332c' : t.ink, flat: 1 }); tape(-58, -172, 116, 38, 'rgba(255,207,125,.92)', 9, 1); g.restore();
    totals(c, Y + 394, t.ink, t.sub); } },

  { id: 'linked', name: '分段上色', note: '每公里一個顏色，長條和地圖互相對照', draw(c) {
    const { g, t } = c, cols = t.set2 || ['#1f6fb5', '#1a9a8a', '#e0a100', '#d9640f', '#c8322b', '#7d5ba6'], off = t.ink + '33';
    const m = c.path([100, Y + 46, 280, 230]); line(g, m.all, off, 12); m.segs.forEach((s, i) => line(g, s, cols[i % 6], 13));
    const big = m.marks.length <= 10; m.marks.forEach((q) => { if (!q.done || !q.at) return; dot(g, q.at, big ? 18 : 16, '#fff', cols[(q.km - 1) % 6], 5); c.num(String(q.km), q.at[0], q.at[1] + 9, big ? 26 : 22, { al: 'center', col: '#1d1e20', flat: 1 }); }); dot(g, m.at, 13, '#1d1e20', '#fff', 5);
    c.cells({ x: 430, y: Y, w: 566, h: 324, pitch: 54, fixed: 190 }, (r, W, i) => { const bx = 70, bw = W - 190, y = 8, L = bw * r.len * r.q, col = cols[i % 6]; dot(g, [bx - 34, y + 19], 20, r.q > 0 ? col : off); c.num(r.label, bx - 34, y + (r.tail ? 27 : 30), r.tail ? 24 : 30, { al: 'center', col: '#fff', flat: 1 });
      g.fillStyle = t.ink + '12'; g.fillRect(bx, y, bw, 38); g.fillStyle = col; g.fillRect(bx, y, L, 38); if (r.best && r.done && L > 90) c.zh('最快', bx + L - 12, y + 29, 26, { al: 'right', col: '#fff', flat: 1 }); if (r.done) c.num(r.pace, W, y + 34, 42, { al: 'right', col: t.ink }); });
    totals(c, Y + 392, t.ink, t.sub); } },
];
function shade2(h) { const n = parseInt(h.slice(1), 16), f = (v) => Math.round(v + (255 - v) * .38).toString(16).padStart(2, '0'); return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`; }
