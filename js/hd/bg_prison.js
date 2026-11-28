/* DARK MOOD Ⅳ 监狱室内 HD 背景（DM.HDBG）
 * ------------------------------------------------------------------
 * rotunda(+memorial/dark) watch_desk front_desk dining kitchen director_room broadcast_room archive
 * visiting_room cellblock cell solitary workshop bath boiler_room
 * 设计坐标 1920x1080；锚点 = locations.js × 4。2008 年 9 月，台风中的不归谷：明治末年的红砖放射状监狱。
 * 光照流程：反照率 → AO/接触阴影 → 低分辨率光照贴图 multiply → 自发光（灯泡、天窗、屏幕、线香、浮尘）。
 * 规则：ES5；不用 ctx.filter / Path2D / roundRect；shadowBlur 只经 K.shadow；确定性随机（K.rng）。
 * rotunda 是审判全景：圆柱投影，所有横向结构都用 cos(2πx/W) 弯曲（两端斜率为 0），与水平镜像拼接时无折痕。
 */
(function (root) {
  'use strict';
  var DM = root.DM = root.DM || {};
  var K = DM.HK;
  if (!K || !DM.HDBG) return;
  var W = K.DW, H = K.DH, PI = Math.PI, TAU = PI * 2;
  var KX = 0;                          // 当前场景主光的水平方向（-1 左 … 1 右）

  /* ================================================================
   * 基础工具
   * ================================================================ */
  function setKey(kx) { KX = kx; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function M(q, a, b, c) { return K.byModel(q, a, b, c); }
  function fillP(g, pts, st) { K.poly(g, pts); g.fillStyle = st; g.fill(); }
  function rect(g, x, y, w, h, st) { g.fillStyle = st; g.fillRect(x, y, w, h); }
  function hi(a) { return 'rgba(255,236,210,' + a + ')'; }
  function lo(a) { return 'rgba(0,0,0,' + a + ')'; }
  function cold(a) { return 'rgba(18,26,44,' + a + ')'; }
  function circle(g, x, y, r, st) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = st; g.fill(); }
  function ell(g, x, y, rx, ry, st) { K.ellipse(g, x, y, rx, ry); g.fillStyle = st; g.fill(); }
  function stroke(g, w, st) { g.lineWidth = w; g.strokeStyle = st; g.stroke(); }
  function seg(g, x0, y0, x1, y1, w, st) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); stroke(g, w, st); }
  function cylGrad(g, x, w, col, o) {
    o = o || {};
    var h = KX <= 0 ? 0.32 : 0.68;
    return K.lin(g, x, 0, x + w, 0, [
      [0, K.shade(col, -0.55)], [Math.max(0.05, h - 0.22), K.shade(col, -0.05)],
      [h, K.shade(col, o.spec || 0.28)], [Math.min(0.95, h + 0.2), col], [1, K.shade(col, -0.62)]]);
  }
  function cyl(g, x, y, w, h, col, o) { g.fillStyle = cylGrad(g, x, w, col, o); g.fillRect(x, y, w, h); }
  function metalGrad(g, x0, y0, x1, y1, base) {
    return K.lin(g, x0, y0, x1, y1, [[0, K.shade(base, -0.6)], [0.3, K.shade(base, -0.1)], [0.45, K.shade(base, 0.45)],
      [0.55, K.shade(base, 0.1)], [0.8, K.shade(base, -0.35)], [1, K.shade(base, -0.65)]]);
  }
  // 纹理填充当前路径（可非等比缩放）；tex=0 时回退纯色
  function texFill(g, q, fallback, t, ox, oy, sx, sy, alpha) {
    if (!t || q.tex <= 0) { if (alpha !== undefined) { g.save(); g.globalAlpha *= alpha; } g.fillStyle = fallback; g.fill(); if (alpha !== undefined) g.restore(); return; }
    var size = K.tileSize(q, t[2]), tile = K.tex(t[0], t[1], size);
    var pat = g.createPattern(tile, 'repeat');
    g.save(); if (alpha !== undefined) g.globalAlpha *= alpha;
    g.translate(ox || 0, oy || 0); var m = t[2] / tile.width; g.scale(m * (sx || 1), m * (sy || 1));
    g.fillStyle = pat; g.fill(); g.restore();
  }
  function texRect(g, q, x, y, w, h, fallback, t, ox, oy, sx, sy, alpha) { g.beginPath(); g.rect(x, y, w, h); texFill(g, q, fallback, t, ox, oy, sx, sy, alpha); }
  function bevel(g, x, y, w, h, b, ha, la) {
    ha = ha === undefined ? 0.16 : ha; la = la === undefined ? 0.38 : la;
    fillP(g, [x, y, x + w, y, x + w - b, y + b, x + b, y + b], hi(ha));
    fillP(g, [x, y + h, x + b, y + h - b, x + w - b, y + h - b, x + w, y + h], lo(la));
    var L = KX <= 0, l1 = L ? hi(ha * 0.7) : lo(la * 0.6), r1 = L ? lo(la * 0.7) : hi(ha * 0.6);
    fillP(g, [x, y, x + b, y + b, x + b, y + h - b, x, y + h], l1);
    fillP(g, [x + w, y, x + w, y + h, x + w - b, y + h - b, x + w - b, y + b], r1);
  }
  function groove(g, x, y, w, h, b, a) {
    a = a === undefined ? 0.4 : a;
    fillP(g, [x, y, x + w, y, x + w - b, y + b, x + b, y + b], lo(a));
    fillP(g, [x, y + h, x + b, y + h - b, x + w - b, y + h - b, x + w, y + h], hi(a * 0.35));
    fillP(g, [x, y, x + b, y + b, x + b, y + h - b, x, y + h], KX <= 0 ? lo(a * 0.8) : hi(a * 0.3));
    fillP(g, [x + w, y, x + w, y + h, x + w - b, y + h - b, x + w - b, y + b], KX <= 0 ? hi(a * 0.3) : lo(a * 0.8));
  }
  // 多层叠加的柔和矩形阴影（不用 shadowBlur）
  function softRect(g, x, y, w, h, r, a, col) {
    col = col || '#000';
    for (var i = 0; i < 4; i++) {
      var e = r * (1 - i / 4);
      K.rr(g, x - e, y - e, w + e * 2, h + e * 2, e + 2);
      g.fillStyle = K.rgba(col, a / 4); g.fill();
    }
  }
  function wallShadow(g, q, x, y, w, h, a) { if (q.light >= 1) softRect(g, x + 7, y + 10, w, h, 12, a === undefined ? 0.35 : a); }
  function glowRect(g, x, y, w, h, c, a) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = K.rgba(c, a); g.fillRect(x, y, w, h); g.restore(); }
  function LT(x, y, r, color, i, flicker, kind) { return { x: x, y: y, r: r, color: color, i: i, flicker: flicker || 0, kind: kind }; }
  // 不规则的斑块路径（剥落、水渍、青苔）
  // 上半椭圆弧路径（不依赖 ctx.ellipse）
  function earc(g, cx, cy, rx, ry) {
    g.beginPath(); var n = 48;
    for (var i = 0; i <= n; i++) { var t = PI + PI * i / n, x = cx + Math.cos(t) * rx, y = cy + Math.sin(t) * ry; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  }
  function blobPath(g, cx, cy, rx, ry, rnd, n, jag) {
    n = n || 12; jag = jag === undefined ? 0.35 : jag;
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU, rr = 1 - jag / 2 + rnd() * jag;
      var x = cx + Math.cos(a) * rx * rr, y = cy + Math.sin(a) * ry * rr;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  }

  /* ---------------- 单点透视房间 ---------------- */
  // 后墙铺满画面；vx,vy 消失点；base 后墙墙脚 y；f 相机到后墙的距离（设计像素）
  function Room(vx, vy, base, f) {
    var R = { vx: vx, vy: vy, base: base, f: f || 1500 };
    R.dB = (H - vy) / (base - vy);
    R.p = function (x, y, k) { return [vx + (x - vx) * k, vy + (y - vy) * k]; };
    R.yAt = function (d) { return vy + (base - vy) * d; };
    R.fp = function (X, d) { return [vx + (X - vx) * d, vy + (base - vy) * d]; };
    return R;
  }
  // 透视长方体：正面 (x,y,w,h)，背面缩放 k（<1 表示背面更远）
  function boxGeo(R, x, y, w, h, k) {
    var p = R.p, tl = p(x, y, k), tr = p(x + w, y, k), bl = p(x, y + h, k), br = p(x + w, y + h, k);
    return {
      x: x, y: y, w: w, h: h, k: k, tl: tl, tr: tr, bl: bl, br: br,
      top: y > R.vy ? [x, y, x + w, y, tr[0], tr[1], tl[0], tl[1]] : null,
      bottom: y + h < R.vy ? [x, y + h, x + w, y + h, br[0], br[1], bl[0], bl[1]] : null,
      left: x > R.vx ? [x, y, tl[0], tl[1], bl[0], bl[1], x, y + h] : null,
      right: x + w < R.vx ? [x + w, y, x + w, y + h, br[0], br[1], tr[0], tr[1]] : null
    };
  }
  function box(g, q, R, x, y, w, h, k, o) {
    o = o || {};
    var b = boxGeo(R, x, y, w, h, k), col = o.col || '#4a2c1a';
    var sideL = KX < 0 ? 0.06 : -0.32, sideR = KX < 0 ? -0.34 : 0.04;
    if (b.left && o.sides !== false) { K.poly(g, b.left); texFill(g, q, o.sideCol || col, o.t); fillP(g, b.left, sideL >= 0 ? hi(sideL) : lo(-sideL)); }
    if (b.right && o.sides !== false) { K.poly(g, b.right); texFill(g, q, o.sideCol || col, o.t); fillP(g, b.right, sideR >= 0 ? hi(sideR) : lo(-sideR)); }
    if (b.bottom && o.bottomFace !== false) fillP(g, b.bottom, K.shade(col, -0.6));
    if (b.top && o.topFace !== false) {
      K.poly(g, b.top); texFill(g, q, o.topCol || K.shade(col, 0.1), o.tt || o.t);
      K.poly(g, b.top); g.fillStyle = K.lin(g, 0, b.tl[1], 0, y, [hi(0.02), hi(o.topHi === undefined ? 0.12 : o.topHi)]); g.fill();
    }
    if (o.front !== false) {
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, col, o.t);
      g.fillStyle = K.lin(g, 0, y, 0, y + h, [hi(0.05), lo(o.frontLo === undefined ? 0.24 : o.frontLo)]); g.fillRect(x, y, w, h);
    }
    if (o.edge !== false && q.light >= 1 && b.top) { g.fillStyle = hi(0.2); g.fillRect(x, y, w, Math.max(1.2, h * 0.01)); }
    return b;
  }
  // 透视木地板（逐板仿射纹理映射）
  function plankFloor(g, q, R, o) {
    o = o || {};
    var vx = R.vx, base = R.base, dB = R.dB, pw = o.pw || 70, rnd = K.rng(o.seed || 7);
    var far = o.far || '#2c1a0e', near = o.near || '#5a3a20', t = o.t || TX.floor;
    K.poly(g, [0, base, W, base, W, H, 0, H]);
    g.fillStyle = K.lin(g, 0, base, 0, H, [far, near]); g.fill();
    var pat = null, N = 0;
    if (q.tex > 0) { N = K.tileSize(q, t[2]); pat = g.createPattern(K.tex(t[0], t[1], N), 'repeat'); }
    var Lz = (o.len || 7) * pw / R.f, zF = 1 / dB;
    for (var X = -pw * 8; X < W + pw * 8; X += pw) {
      var a0 = X, a1 = X + pw, f0 = vx + (a0 - vx) * dB, f1 = vx + (a1 - vx) * dB;
      if (f1 < -50 || f0 > W + 50) continue;
      var pts = [a0, base, a1, base, f1, H, f0, H];
      if (pat) {
        g.save(); K.poly(g, pts); g.clip();
        var wf = f1 - f0, bx = f0 - a0, by = H - base, rep = 2 + rnd() * 1.5;
        g.globalAlpha = o.ta || 0.95;
        g.transform(wf / N, 0, bx / (N * rep), by / (N * rep), a0, base);
        g.fillStyle = pat; g.fillRect(0, -N, N, N * (rep + 2));
        g.restore();
      }
      var tone = rnd.range(-1, 1);
      fillP(g, pts, tone > 0 ? hi(tone * 0.05) : lo(-tone * 0.16));
      if (q.model >= 1) {
        var z = 1 - rnd() * Lz;
        while (z > zF) {
          var d = 1 / z, y = R.yAt(d), xa = vx + (a0 - vx) * d, xb = vx + (a1 - vx) * d;
          rect(g, xa, y - 0.8 * d, xb - xa, 1.4 * d, lo(0.5));
          z -= Lz * (0.8 + rnd() * 0.4);
        }
      }
    }
    for (var X2 = -pw * 8; X2 < W + pw * 8; X2 += pw) {
      var fx = vx + (X2 - vx) * dB;
      if ((fx < -60 || fx > W + 60) && (X2 < 0 || X2 > W)) continue;
      fillP(g, [X2 - 0.7, base, X2 + 0.7, base, fx + 0.7 * dB, H, fx - 0.7 * dB, H], lo(0.55));
    }
    K.poly(g, [0, base, W, base, W, H, 0, H]);
    g.fillStyle = K.lin(g, 0, base, 0, H, [[0, lo(0.42)], [0.25, lo(0.12)], [1, lo(0)]]); g.fill();
  }
  // 透视方砖/瓷砖/石板地面
  function tileFloor(g, q, R, o) {
    o = o || {};
    var vx = R.vx, base = R.base, dB = R.dB, ts = o.tile || 110, rnd = K.rng(o.seed || 9);
    var zF = 1 / dB, dz = ts / R.f;
    K.poly(g, [0, base, W, base, W, H, 0, H]); g.fillStyle = o.mortar || '#141018'; g.fill();
    var gap = o.gap === undefined ? 2.2 : o.gap, rows = [], z = 1;
    while (z > zF - dz) { rows.push(z); z -= dz; }
    for (var r = 0; r < rows.length; r++) {
      var dA = 1 / rows[r], dBn = rows[r] - dz > 0.05 ? 1 / (rows[r] - dz) : dB * 2;
      var yA = R.yAt(dA), yB = R.yAt(dBn);
      if (yA > H) break;
      var off = o.stagger ? (r % 2) * ts * 0.5 : 0;
      for (var X = -ts * 8 + off; X < W + ts * 8; X += ts) {
        var ga = gap * dA * 0.5, gb = gap * dBn * 0.5;
        var x0a = vx + (X - vx) * dA, x1a = vx + (X + ts - vx) * dA, x0b = vx + (X - vx) * dBn, x1b = vx + (X + ts - vx) * dBn;
        if (Math.max(x1a, x1b) < 0 || Math.min(x0a, x0b) > W) continue;
        var pts = [x0a + ga, yA + ga, x1a - ga, yA + ga, x1b - gb, yB - gb, x0b + gb, yB - gb];
        var ci = (Math.round(X / ts) + r) & 1, col = o.cols ? o.cols[ci] : o.col, tv = rnd.range(-1, 1);
        K.poly(g, pts); texFill(g, q, col, o.ts ? o.ts[ci] : o.t, x0a * 0.37, yA * 0.53);
        fillP(g, pts, tv > 0 ? hi(tv * (o.vr || 0.05)) : lo(-tv * (o.vr || 0.05) * 2.4));
        if (q.model >= 1 && o.lip !== false) fillP(g, [x0a + ga, yA + ga, x1a - ga, yA + ga, x1a - ga - 2 * dA, yA + ga + 2.5 * dA, x0a + ga + 2 * dA, yA + ga + 2.5 * dA], hi(0.06));
      }
    }
    K.poly(g, [0, base, W, base, W, H, 0, H]);
    g.fillStyle = K.lin(g, 0, base, 0, H, [[0, lo(0.45)], [0.3, lo(0.1)], [1, lo(0)]]); g.fill();
  }
  // 水泥地：纹理 + 朝消失点的伸缩缝 + 污渍 + 湿气反光
  function concreteFloor(g, q, R, o) {
    o = o || {};
    var base = R.base, vx = R.vx, dB = R.dB, rnd = K.rng(o.seed || 31);
    var P = [0, base, W, base, W, H, 0, H];
    K.poly(g, P); g.fillStyle = K.lin(g, 0, base, 0, H, [o.far || '#2e2e2c', o.near || '#565652']); g.fill();
    if (q.tex > 0) { K.poly(g, P); texFill(g, q, '#444', o.t || TX.concrete, 0, base, 1.4, 0.5, 0.7); }
    var js = o.joint || 320;
    for (var X = -js * 6; X < W + js * 6; X += js) { var fx = vx + (X - vx) * dB; if ((fx < -50 && X < 0) || (fx > W + 50 && X > W)) continue; fillP(g, [X - 0.8, base, X + 0.8, base, fx + 1.2 * dB, H, fx - 1.2 * dB, H], lo(0.45)); }
    var zz = 1;
    while (zz > 1 / dB) { var d = 1 / zz, y = R.yAt(d); rect(g, vx + (-js * 6 - vx) * d, y, W * 4 * d, Math.max(1, 1.6 * d * 0.6), lo(0.38)); zz -= (o.rowZ || 0.22); }
    if (q.model >= 1) {
      for (var s = 0; s < M(q, 0, 6, 12); s++) {
        var sx = rnd.range(100, W - 100), sy = rnd.range(base + 40, H - 30), sr = rnd.range(40, 140) * (sy - R.vy) / (H - R.vy);
        g.save(); blobPath(g, sx, sy, sr, sr * 0.28, rnd, 14, 0.5); g.fillStyle = rnd() < 0.6 ? lo(0.12) : 'rgba(60,46,30,0.14)'; g.fill(); g.restore();
      }
    }
    K.poly(g, P); g.fillStyle = K.lin(g, 0, base, 0, H, [[0, lo(0.45)], [0.3, lo(0.1)], [1, lo(0)]]); g.fill();
  }
  // 低分辨率光照贴图 → multiply。项：{x,y,r,ry,c,i,fall,q} 椭圆；{pts,c,i,fx0..,q} 多边形；{lin:[..],stops,q} 整屏渐变
  function lightMap(g, q, amb, list) {
    var f = q.light >= 2 ? 0.25 : q.light === 1 ? 0.2 : 0.125;
    var lw = Math.max(32, Math.round(W * q.s * f)), lh = Math.max(18, Math.round(H * q.s * f));
    var c = K.canvas(lw, lh), x = c.getContext('2d');
    x.setTransform(lw / W, 0, 0, lh / H, 0, 0);
    x.fillStyle = K.mix(amb, '#ffffff', 0.07); x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    for (var i = 0; i < list.length; i++) {
      var L = list[i];
      if ((L.q || 0) > q.light) continue;
      if (L.lin) { x.fillStyle = K.lin(x, L.lin[0], L.lin[1], L.lin[2], L.lin[3], L.stops); x.fillRect(0, 0, W, H); continue; }
      if (L.pts) { K.poly(x, L.pts); x.fillStyle = K.lin(x, L.fx0, L.fy0, L.fx1, L.fy1, [[0, K.rgba(L.c, L.i)], [1, K.rgba(L.c, 0)]]); x.fill(); continue; }
      x.save(); x.translate(L.x, L.y); x.scale(1, (L.ry || L.r) / L.r);
      var a = L.i, fall = L.fall || 0.4;
      x.fillStyle = K.rad(x, 0, 0, 0, L.r, [[0, K.rgba(L.c, a)], [fall, K.rgba(L.c, a * 0.45)], [1, K.rgba(L.c, 0)]]);
      x.fillRect(-L.r, -L.r, L.r * 2, L.r * 2); x.restore();
    }
    g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(c, 0, 0, W, H); g.restore();
  }
  function shaft(g, q, pts, c, a, x0, y0, x1, y1) { if (q.light >= 2) K.shaft(g, pts, c, a, x0, y0, x1, y1); }
  function finish(g, q, o) {
    o = o || {};
    if (o.vOnly) {
      g.fillStyle = K.lin(g, 0, 0, 0, H, [[0, lo(o.vig * 0.9)], [0.25, lo(0)], [0.75, lo(0)], [1, lo(o.vig * 0.8)]]); g.fillRect(0, 0, W, H);
    } else K.vignette(g, W, H, o.vig === undefined ? 0.5 : o.vig, o.inner || 0.42);
    if (q.tex >= 2 && o.grain !== false) {
      g.save(); g.globalCompositeOperation = 'overlay'; g.beginPath(); g.rect(0, 0, W, H);
      texFill(g, q, '#808080', TX.grain, 0, 0, 1, 1, 0.07); g.restore();
    }
  }
  // 潮湿的空气：灯周围的湿气光晕（加色）
  function haze(g, q, x, y, r, c, a) { if (q.light >= 1) K.glow(g, x, y, r, c, a); }

  /* ================================================================
   * 材质预设（参数固定以共享缓存）
   * ================================================================ */
  var TX = {
    brick:   ['brick', { c1: '#4a1c14', c2: '#9c4c34', mortar: '#3e342c', rows: 12, cols: 3, seed: 401 }, 210],
    brickW:  ['brick', { c1: '#2e120c', c2: '#6c3022', mortar: '#2a2420', rows: 12, cols: 3, seed: 402 }, 210],
    brickS:  ['brick', { c1: '#4a1c14', c2: '#9c4c34', mortar: '#3e342c', rows: 12, cols: 3, seed: 401 }, 130],
    plaster: ['plaster', { c1: '#aaa496', c2: '#d8d2c2', seed: 403, stain: 0.5 }, 230],
    plasterG:['plaster', { c1: '#56645a', c2: '#7c8a7c', seed: 404, stain: 0.45 }, 230],
    plasterC:['plaster', { c1: '#9a8e74', c2: '#c4b898', seed: 405, stain: 0.5 }, 230],
    floor:   ['wood', { c1: '#24160c', c2: '#54361e', gap: '#24160c', planks: 1, dir: 'v', seed: 406, ring: 2.4 }, 128],
    floorH:  ['wood', { c1: '#24160c', c2: '#54361e', gap: '#24160c', planks: 1, dir: 'h', seed: 407, ring: 2.4 }, 176],
    woodD:   ['wood', { c1: '#22130a', c2: '#4c2c16', gap: '#22130a', planks: 1, dir: 'v', seed: 408, ring: 2.8 }, 160],
    woodDH:  ['wood', { c1: '#22130a', c2: '#4c2c16', gap: '#22130a', planks: 1, dir: 'h', seed: 409, ring: 2.8 }, 160],
    woodM:   ['wood', { c1: '#3e2412', c2: '#7a4e2a', gap: '#3e2412', planks: 1, dir: 'v', seed: 410, ring: 2.4 }, 160],
    woodMH:  ['wood', { c1: '#3e2412', c2: '#7a4e2a', gap: '#3e2412', planks: 1, dir: 'h', seed: 411, ring: 2.4 }, 160],
    woodL:   ['wood', { c1: '#7a5630', c2: '#b88c5a', gap: '#7a5630', planks: 1, dir: 'h', seed: 412, ring: 2.0 }, 160],
    woodLV:  ['wood', { c1: '#7a5630', c2: '#b88c5a', gap: '#7a5630', planks: 1, dir: 'v', seed: 413, ring: 2.0 }, 160],
    boards:  ['wood', { c1: '#1e120a', c2: '#3e2614', gap: '#0e0804', planks: 4, dir: 'v', seed: 414, ring: 2.6 }, 150],
    concrete:['noise', { c1: '#3c3c3a', c2: '#6a6a66', scale: 7, oct: 4, seed: 415, contrast: 1.3 }, 200],
    concW:   ['noise', { c1: '#5a5a56', c2: '#8a8a84', scale: 6, oct: 4, seed: 416, contrast: 1.2 }, 220],
    flags:   ['stone', { c1: '#3e3c3a', c2: '#6e6a64', mortar: '#1e1c1a', rows: 2, cols: 2, seed: 417, mortarW: 0.012 }, 300],
    ironG:   ['metal', { c1: '#26342e', c2: '#4a5e54', seed: 418 }, 140],
    ironGV:  ['metal', { c1: '#26342e', c2: '#4a5e54', seed: 419, dir: 'v' }, 140],
    iron:    ['metal', { c1: '#18191b', c2: '#3a3d40', seed: 420 }, 120],
    steel:   ['metal', { c1: '#727880', c2: '#c8ccd2', seed: 421 }, 160],
    steelV:  ['metal', { c1: '#727880', c2: '#c8ccd2', seed: 422, dir: 'v' }, 160],
    rust:    ['noise', { c1: '#3a1a0c', c2: '#8a4a22', scale: 12, oct: 4, seed: 423, contrast: 1.5 }, 120],
    paper:   ['paper', { c1: '#cfc4a8', c2: '#ece2c8', seed: 424 }, 120],
    leather: ['noise', { c1: '#2a0e08', c2: '#5a2214', scale: 20, oct: 3, seed: 425, contrast: 1.2 }, 100],
    linen:   ['fabric', { c1: '#c8c0ae', c2: '#e8e2d2', threads: 44, seed: 426 }, 60],
    blanket: ['fabric', { c1: '#26303e', c2: '#3a4658', threads: 36, seed: 427 }, 70],
    khaki:   ['fabric', { c1: '#5a5236', c2: '#7c7250', threads: 36, seed: 428 }, 70],
    tatami:  ['tatami', {}, 120],
    grain:   ['noise', { c1: '#000000', c2: '#ffffff', scale: 32, oct: 2, seed: 77, contrast: 1.2 }, 96]
  };

  /* ================================================================
   * 共用：砖墙、墙裙、拱窗、铁门、灯泡
   * ================================================================ */
  // 风化：水痕（竖向暗条）、白华、青苔、上部 AO
  function weather(g, q, x, y, w, h, o) {
    o = o || {};
    var rnd = K.rng(o.seed || 51);
    if (q.model >= 1) {
      var n = M(q, 0, Math.round(w / 260), Math.round(w / 160));
      for (var i = 0; i < n; i++) {
        var sx = x + rnd() * w, sw = 14 + rnd() * 50, sy = y + rnd() * h * 0.3, sh = h * (0.3 + rnd() * 0.6);
        g.fillStyle = K.lin(g, 0, sy, 0, sy + sh, [lo(0), lo(0.16 + rnd() * 0.14), lo(0.04)]);
        g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + sw * 0.5, sy - 6, sx + sw, sy); g.lineTo(sx + sw * 0.8, sy + sh); g.lineTo(sx + sw * 0.2, sy + sh); g.closePath(); g.fill();
        if (o.efflor !== false && rnd() < 0.5) {
          g.save(); blobPath(g, sx + sw / 2, sy + sh * 0.92, sw * 0.9, 12 + rnd() * 12, rnd, 12, 0.6); g.fillStyle = 'rgba(220,214,200,' + (0.1 + rnd() * 0.12) + ')'; g.fill(); g.restore();
        }
      }
    }
    if (o.moss && q.model >= 1) {
      for (var m = 0; m < M(q, 0, 3, 6); m++) {
        var mx = x + rnd() * w, mr = 30 + rnd() * 60;
        g.save(); blobPath(g, mx, y + h - 6, mr, 14 + rnd() * 16, rnd, 12, 0.6); g.fillStyle = 'rgba(46,62,30,' + (0.25 + rnd() * 0.2) + ')'; g.fill(); g.restore();
      }
    }
    if (o.wet !== false) { g.fillStyle = K.lin(g, 0, y + h * 0.55, 0, y + h, [lo(0), lo(o.wet || 0.25)]); g.fillRect(x, y + h * 0.55, w, h * 0.45); }
  }
  function brickWall(g, q, x, y, w, h, o) {
    o = o || {};
    texRect(g, q, x, y, w, h, o.col || '#6a2e20', o.t || TX.brick, o.ox || 0, o.oy || 0);
    if (q.tex <= 0 && q.model >= 1) {
      // 纯色模式也给出砖缝的暗示（横缝）
      for (var yy = y + 16; yy < y + h; yy += 17.5) rect(g, x, yy, w, 1.4, lo(0.22));
    }
    weather(g, q, x, y, w, h, o);
  }
  // 白灰（或油漆）墙裙：上沿压线 + 剥落处露出砖
  function dado(g, q, x, y, w, h, o) {
    o = o || {};
    var rnd = K.rng(o.seed || 61);
    texRect(g, q, x, y, w, h, o.col || '#c8c2b2', o.t || TX.plaster, 0, 0);
    g.fillStyle = K.lin(g, 0, y, 0, y + h, [hi(0.05), lo(0.12), lo(0.3)]); g.fillRect(x, y, w, h);
    var np = o.noPeel ? 0 : M(q, 1, Math.round(w / 230), Math.round(w / 150));
    for (var i = 0; i < np; i++) {
      var pr = 26 + rnd() * 70, pry = 14 + rnd() * Math.min(34, h * 0.25);
      peel(g, q, x + rnd() * w, y + 12 + pry + rnd() * Math.max(1, h - 40 - pry * 2), pr, pry, (o.seed || 61) * 17 + i);
    }
    // 压线（墙裙上沿的油漆线）
    rect(g, x, y, w, 7, o.line || '#4a4a40'); rect(g, x, y + 7, w, 2, lo(0.3)); rect(g, x, y, w, 1.5, hi(0.2));
    if (o.kick !== false) { rect(g, x, y + h - 16, w, 16, o.kickCol || '#2a2622'); rect(g, x, y + h - 16, w, 1.5, hi(0.12)); }
  }
  // 剥落斑：在指定位置画一块露砖的灰泥破口（带边缘高光/阴影），用于墙裙之外的灰泥墙
  function peel(g, q, px, py, pr, pry, seed) {
    var rnd = K.rng(seed);
    var pts = [], n = 14;
    for (var i = 0; i < n; i++) { var a = i / n * TAU, rr = 0.72 + rnd() * 0.56; pts.push(px + Math.cos(a) * pr * rr, py + Math.sin(a) * pry * rr); }
    g.save(); K.poly(g, pts); g.clip();
    g.beginPath(); g.rect(px - pr * 1.4, py - pry * 1.4, pr * 2.8, pry * 2.8); texFill(g, q, '#6a2e20', TX.brickS);
    g.fillStyle = lo(0.22); g.fill();
    g.restore();
    if (q.model >= 1) {
      g.save(); K.poly(g, pts); g.lineWidth = 2.2; g.strokeStyle = 'rgba(240,234,220,0.55)'; g.stroke();
      g.translate(1.5, 2.5); K.poly(g, pts); g.lineWidth = 2; g.strokeStyle = lo(0.35); g.stroke(); g.restore();
    }
  }
  function peelWall(g, q, x, y, w, h, n, seed) {
    var rnd = K.rng(seed);
    for (var i = 0; i < n; i++) peel(g, q, x + rnd() * w, y + rnd() * h, 24 + rnd() * 60, 14 + rnd() * 30, seed * 13 + i);
  }

  // 雨夜（雨天）的窗外：低垂的云、远处的红砖翼舍或杉林、斜雨
  function stormView(g, q, x, y, w, h, o) {
    o = o || {};
    var rnd = K.rng(o.seed || 71), hz = y + h * (o.horizon === undefined ? 0.62 : o.horizon);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = K.lin(g, 0, y, 0, hz, ['#3a4252', '#5c6676', '#7c8694']); g.fillRect(x, y, w, h);
    for (var c = 0; c < M(q, 2, 5, 8); c++) K.blob(g, x + rnd() * w, y + rnd() * h * 0.5, w * (0.2 + rnd() * 0.3), rnd() < 0.6 ? '#2c3240' : '#8a94a2', 0.4);
    var kind = o.kind || 'wing';
    if (kind === 'wing' || kind === 'yard') {
      // 远处的红砖翼舍：两层，一排排小拱窗
      var wy = hz - h * 0.22;
      fillP(g, [x - 4, hz + 2, x - 4, wy + 8, x + w * 0.55, wy, x + w + 4, wy + 10, x + w + 4, hz + 2], '#4a2c26');
      fillP(g, [x - 4, wy + 8, x + w * 0.55, wy, x + w + 4, wy + 10, x + w + 4, wy + 4, x + w * 0.55, wy - 8, x - 4, wy + 2], '#2c2628');
      for (var i = 0; i < M(q, 4, 7, 10); i++) { var wx = x + w * (i + 0.4) / M(q, 4, 7, 10); rect(g, wx, wy + 18, w * 0.03, h * 0.06, 'rgba(20,16,18,0.8)'); }
      if (kind === 'yard') {
        // 刑场的内墙（更远、更低）
        rect(g, x + w * 0.2, hz - h * 0.08, w * 0.5, h * 0.08, '#3c2a28');
      }
      g.fillStyle = K.lin(g, 0, hz, 0, y + h, ['#3a3a40', '#2a2a30']); g.fillRect(x, hz, w, y + h - hz);
      for (var pd = 0; pd < M(q, 1, 3, 5); pd++) ell(g, x + rnd() * w, hz + rnd() * (y + h - hz), 20 + rnd() * 40, 3, 'rgba(160,170,190,0.25)');
    } else if (kind === 'trees') {
      for (var t = 0; t < M(q, 6, 12, 18); t++) {
        var tx = x + rnd() * w, th = h * (0.25 + rnd() * 0.3), tw = th * 0.32;
        fillP(g, [tx, hz - th, tx + tw, hz + 4, tx - tw, hz + 4], K.mix('#0e1a16', '#2a3a34', rnd() * 0.5));
      }
      g.fillStyle = K.lin(g, 0, hz, 0, y + h, ['#16201c', '#0e1412']); g.fillRect(x, hz, w, y + h - hz);
    } else if (kind === 'dome') {
      // 俯瞰中央看守所的穹顶：铁皮屋顶的弧面与天窗
      var dy = y + h * 0.35;
      g.fillStyle = K.lin(g, 0, dy, 0, y + h, ['#4c5258', '#2c3034']);
      g.beginPath(); g.moveTo(x - 4, y + h + 4); g.lineTo(x - 4, dy + h * 0.3); g.quadraticCurveTo(x + w * 0.5, dy - h * 0.25, x + w + 4, dy + h * 0.3); g.lineTo(x + w + 4, y + h + 4); g.closePath(); g.fill();
      for (var r2 = 0; r2 < M(q, 4, 8, 12); r2++) { var rx = x + w * (r2 + 0.5) / M(q, 4, 8, 12); seg(g, rx, dy + h * 0.1 + Math.abs(rx - x - w / 2) / w * h * 0.5, x + w / 2 + (rx - x - w / 2) * 1.6, y + h, 2, 'rgba(20,24,28,0.6)'); }
      fillP(g, [x + w * 0.42, dy + h * 0.02, x + w * 0.58, dy + h * 0.02, x + w * 0.56, dy - h * 0.1, x + w * 0.44, dy - h * 0.1], '#7a8692');
      rect(g, x + w * 0.44, dy - h * 0.1, w * 0.12, 3, '#2a2e34');
    }
    // 斜雨
    if (q.model >= 1 || o.rain) {
      g.strokeStyle = 'rgba(210,220,236,0.28)'; g.lineWidth = 1.2;
      for (var s = 0; s < M(q, 10, 40, 80) * Math.max(0.4, w * h / 120000); s++) { var sx = x + rnd() * (w + 60), sy = y + rnd() * h; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 12, sy + 34); g.stroke(); }
    }
    // 玻璃上的水珠与流痕
    if (q.model >= 1) {
      for (var d = 0; d < M(q, 0, 14, 30) * Math.max(0.4, w * h / 120000); d++) {
        var dx = x + rnd() * w, dy2 = y + rnd() * h, dr = 1.2 + rnd() * 2.6;
        circle(g, dx, dy2, dr, 'rgba(200,210,226,0.3)'); circle(g, dx - dr * 0.3, dy2 - dr * 0.3, dr * 0.35, 'rgba(255,255,255,0.4)');
        if (rnd() < 0.3) seg(g, dx, dy2, dx + rnd.range(-3, 3), dy2 + 20 + rnd() * 40, 1.2, 'rgba(190,200,220,0.2)');
      }
    }
    g.fillStyle = 'rgba(160,176,200,0.08)'; g.fillRect(x, y, w, h);
    g.restore();
  }
  // 砖拱窗：砖砌拱圈 + 深窗洞 + 木框玻璃 + 铁栅。返回玻璃区域
  function archWindow(g, q, x, y, w, h, o) {
    o = o || {};
    var ar = o.arch === undefined ? w * 0.5 : o.arch, rv = o.reveal || 16;
    function archPath(ax, ay, aw, ah, r) {
      g.beginPath(); g.moveTo(ax, ay + ah); g.lineTo(ax, ay + r);
      if (r > 0) g.quadraticCurveTo(ax, ay, ax + aw / 2, ay), g.quadraticCurveTo(ax + aw, ay, ax + aw, ay + r);
      else g.lineTo(ax + aw, ay);
      g.lineTo(ax + aw, ay + ah); g.closePath();
    }
    // 拱圈（立砌的砖）
    if (ar > 0 && o.ring !== false) {
      var rw = 26;
      archPath(x - rw, y - rw, w + rw * 2, ar + rw + 4, ar + rw);
      texFill(g, q, '#7a3a26', TX.brickS); g.fillStyle = lo(0.08); g.fill();
      if (q.model >= 1) {
        var nv = Math.round((w + rw * 2) / 14);
        for (var i = 0; i <= nv; i++) {
          var t = i / nv, a = PI + t * PI;
          var cx = x + w / 2, rx0 = w / 2, rx1 = w / 2 + rw, ry0 = ar, ry1 = ar + rw;
          seg(g, cx + Math.cos(a) * rx0, y + ar + Math.sin(a) * ry0, cx + Math.cos(a) * rx1, y + ar + Math.sin(a) * ry1, 1.6, 'rgba(50,40,32,0.7)');
        }
      }
    }
    // 窗洞（深色的侧面）
    archPath(x, y, w, h, ar); g.fillStyle = '#1c1210'; g.fill();
    var gx = x + rv, gy = y + rv * 0.7, gw = w - rv * 2, gh = h - rv * 1.4;
    g.save(); archPath(gx, gy, gw, gh, Math.max(0, ar - rv)); g.clip();
    stormView(g, q, gx, gy, gw, gh, { kind: o.kind, seed: o.seed, horizon: o.horizon });
    // 窗框（木）
    var fc = o.frame || '#3a2a1e', cols = o.cols || 2, rows = o.rows || 3;
    for (var c = 1; c < cols; c++) rect(g, gx + gw * c / cols - 3, gy, 6, gh, fc);
    for (var r = 1; r < rows; r++) rect(g, gx, gy + gh * r / rows - 3, gw, 6, fc);
    g.fillStyle = K.lin(g, gx, gy, gx + gw, gy + gh, ['rgba(220,230,245,0.12)', 'rgba(255,255,255,0)', 'rgba(220,230,245,0.08)']); g.fillRect(gx, gy, gw, gh);
    g.restore();
    archPath(gx, gy, gw, gh, Math.max(0, ar - rv)); stroke(g, 5, fc);
    // 侧面阴影（窗洞深度）
    if (q.light >= 1) { g.save(); archPath(x, y, w, h, ar); g.clip(); K.ao(g, x, y, w, h, rv * 1.4, 0.55); g.restore(); }
    // 铁栅
    if (o.bars !== false) {
      var nb = o.nbars || Math.max(3, Math.round(gw / 34));
      for (var b = 1; b < nb; b++) {
        var bx = gx + gw * b / nb, top = gy + (ar > 0 ? Math.max(0, ar - rv) * (1 - Math.sqrt(1 - Math.pow((bx - gx - gw / 2) / (gw / 2), 2))) : 0);
        g.fillStyle = cylGrad(g, bx - 4, 8, '#2a2c2e'); g.fillRect(bx - 4, top, 8, gy + gh - top);
      }
      rect(g, gx, gy + gh * 0.5 - 4, gw, 8, '#26282a'); rect(g, gx, gy + gh * 0.5 - 4, gw, 1.5, hi(0.12));
    }
    // 窗台
    if (o.sill !== false) {
      g.fillStyle = K.lin(g, 0, y + h, 0, y + h + 18, ['#8a8478', '#4a4640']); g.fillRect(x - 14, y + h - 2, w + 28, 18);
      rect(g, x - 14, y + h - 2, w + 28, 2, hi(0.25));
      if (q.light >= 1) { g.fillStyle = K.lin(g, 0, y + h + 16, 0, y + h + 44, [lo(0.35), lo(0)]); g.fillRect(x - 10, y + h + 16, w + 20, 28); }
    }
    return { x: gx, y: gy, w: gw, h: gh };
  }
  function windowGlow(g, q, Wn, a, c) {
    if (!Wn || q.light < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    c = c || '170,190,220';
    g.fillStyle = K.lin(g, 0, Wn.y, 0, Wn.y + Wn.h, ['rgba(' + c + ',' + a + ')', 'rgba(' + c + ',' + (a * 0.35) + ')']); g.fillRect(Wn.x, Wn.y, Wn.w, Wn.h);
    g.restore();
    K.glow(g, Wn.x + Wn.w / 2, Wn.y + Wn.h / 2, Math.max(Wn.w, Wn.h) * 0.9, '#9aaecc', a * 0.6);
  }
  // 牢房铁门（正面）。o: { col, num, slot, peep, frame, open }
  function ironDoor(g, q, x, y, w, h, o) {
    o = o || {};
    var rnd = K.rng(o.seed || 81), col = o.col || '#3e5048';
    // 门框（铁）
    rect(g, x - 14, y - 14, w + 28, h + 14, '#1c1e1e'); rect(g, x - 14, y - 14, w + 28, 3, hi(0.12));
    g.beginPath(); g.rect(x, y, w, h); texFill(g, q, col, TX.ironGV);
    if (q.tex > 0) { g.fillStyle = K.rgba(col, 0.5); g.fillRect(x, y, w, h); }
    g.fillStyle = K.lin(g, x, 0, x + w, 0, [hi(0.06), lo(0.08), lo(0.3)]); g.fillRect(x, y, w, h);
    // 斑驳：油漆剥落处的锈
    if (q.model >= 1) {
      for (var i = 0; i < M(q, 0, 5, 10); i++) {
        var px = x + rnd() * w, py = y + rnd() * h, pr = 4 + rnd() * 16;
        g.save(); blobPath(g, px, py, pr, pr * (0.5 + rnd() * 0.6), rnd, 10, 0.6); texFill(g, q, '#6a3416', TX.rust); g.restore();
      }
      // 锈迹往下流
      for (var j = 0; j < M(q, 0, 3, 6); j++) { var rx = x + rnd() * w; g.fillStyle = K.lin(g, 0, y + h * 0.3, 0, y + h, ['rgba(110,50,20,0)', 'rgba(110,50,20,0.35)']); g.fillRect(rx, y + h * (0.3 + rnd() * 0.3), 3 + rnd() * 5, h * 0.5); }
    }
    // 横向加强筋 + 铆钉
    var bands = [0.08, 0.5, 0.92];
    for (var b = 0; b < bands.length; b++) {
      var by = y + h * bands[b] - 8;
      rect(g, x + 4, by, w - 8, 16, K.shade(col, -0.18)); rect(g, x + 4, by, w - 8, 2, hi(0.15)); rect(g, x + 4, by + 14, w - 8, 2, lo(0.35));
      if (q.model >= 1) for (var r = 0; r < 6; r++) { var rvx = x + 12 + r * (w - 24) / 5; circle(g, rvx, by + 8, 3, K.shade(col, -0.3)); circle(g, rvx - 1, by + 7, 1.2, hi(0.3)); }
    }
    // 铰链（左侧）
    for (var hg = 0; hg < 2; hg++) { var hy = y + h * (hg ? 0.82 : 0.14); rect(g, x - 10, hy - 10, 40, 20, '#1a1c1c'); rect(g, x - 10, hy - 10, 40, 2, hi(0.12)); }
    // 窥视孔（带转盖）
    if (o.peep !== false) {
      var pxc = x + w * 0.5, pyc = y + h * 0.3;
      circle(g, pxc, pyc, 15, '#1a1c1c'); circle(g, pxc, pyc, 9, '#060606'); circle(g, pxc, pyc, 9, o.peepLit ? 'rgba(255,220,150,0.5)' : lo(0.2));
      g.save(); g.translate(pxc, pyc); g.rotate(-0.5); K.rr(g, -6, -26, 12, 24, 4); g.fillStyle = K.shade(col, -0.25); g.fill(); g.restore();
    }
    // 送饭口
    if (o.slot !== false) {
      var sx = x + w * 0.2, sy = y + h * 0.6, sw = w * 0.6, sh = h * 0.08;
      rect(g, sx - 5, sy - 5, sw + 10, sh + 10, '#1a1c1c');
      rect(g, sx, sy, sw, sh, K.shade(col, -0.12)); bevel(g, sx, sy, sw, sh, 3, 0.15, 0.4);
      rect(g, sx + sw / 2 - 10, sy + sh * 0.35, 20, 6, '#2a2a28');
    }
    // 门闩与锁
    var lx = x + w - 30;
    rect(g, lx - 6, y + h * 0.44, 30, 50, '#1e2020'); circle(g, lx + 9, y + h * 0.44 + 32, 5, '#0a0a0a');
    g.fillStyle = metalGrad(g, 0, y + h * 0.44 + 6, 0, y + h * 0.44 + 18, '#6a6a64'); g.fillRect(lx - 34, y + h * 0.44 + 8, 50, 10);
    // 番号牌
    if (o.num) {
      var nx = x + w * 0.5 - 34, ny = y - 12 - 38;
      if (o.numOnDoor) ny = y + h * 0.12;
      rect(g, nx, ny, 68, 30, '#e8e2d0'); rect(g, nx, ny, 68, 30, lo(0.08)); g.strokeStyle = '#2a2a28'; g.lineWidth = 2; g.strokeRect(nx, ny, 68, 30);
      K.text(g, o.num, nx + 34, ny + 16, 18, '#1a1a1a', { weight: 'bold', font: 'Georgia,serif' });
    }
    if (q.light >= 1) K.ao(g, x, y, w, h, 18, 0.35, 'tlr');
    return { x: x, y: y, w: w, h: h };
  }
  // 裸灯泡 + 搪瓷灯罩（吊灯）
  function bulbLamp(g, q, x, y, o) {
    o = o || {};
    var s = o.s || 1, top = o.top === undefined ? 0 : o.top;
    seg(g, x, top, x, y - 22 * s, 2 * s, '#141210');
    g.fillStyle = metalGrad(g, x - 7 * s, 0, x + 7 * s, 0, '#5a5248'); g.fillRect(x - 6 * s, y - 26 * s, 12 * s, 12 * s);
    if (o.shade !== false) {
      g.beginPath(); g.moveTo(x - 10 * s, y - 16 * s); g.lineTo(x + 10 * s, y - 16 * s); g.lineTo(x + 44 * s, y + 6 * s); g.lineTo(x - 44 * s, y + 6 * s); g.closePath();
      g.fillStyle = K.lin(g, 0, y - 16 * s, 0, y + 6 * s, [o.shadeCol || '#2e4a3e', K.shade(o.shadeCol || '#2e4a3e', -0.4)]); g.fill();
      ell(g, x, y + 6 * s, 44 * s, 6 * s, '#e8e2d0');
    }
    var lit = o.lit !== false;
    g.fillStyle = K.rad(g, x - 3 * s, y + 6 * s, 1, 13 * s, lit ? ['#ffffff', '#fff0c0', '#e8b860'] : ['#a8a090', '#6a645a', '#3a3630']);
    ell(g, x, y + 10 * s, 10 * s, 12 * s, g.fillStyle);
    return { x: x, y: y + 10 * s, s: s, lit: lit };
  }
  function bulbGlow(g, q, B, a) {
    if (!B.lit) return;
    a = a === undefined ? 0.6 : a;
    K.glow(g, B.x, B.y, 26 * B.s, '#fff2c8', a);
    if (q.light >= 1) { K.glow(g, B.x, B.y, 120 * B.s, '#ffc878', a * 0.35); haze(g, q, B.x, B.y + 10, 260 * B.s, '#e8b070', a * 0.12); }
  }
  function wallClock(g, q, cx, cy, r, hh, mm, o) {
    o = o || {};
    wallShadow(g, q, cx - r, cy - r, r * 2, r * 2, 0.3);
    circle(g, cx, cy, r + 6, o.rim || '#3a2a1a'); circle(g, cx, cy, r + 2, '#8a6a3a'); circle(g, cx, cy, r, '#efe8d6');
    for (var t = 0; t < 12; t++) { var a = t / 12 * TAU; seg(g, cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78, cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92, t % 3 ? 1.5 : 3.5, '#222'); }
    var ah = (hh + mm / 60) / 12 * TAU - PI / 2, am = mm / 60 * TAU - PI / 2;
    seg(g, cx, cy, cx + Math.cos(ah) * r * 0.5, cy + Math.sin(ah) * r * 0.5, Math.max(2.5, r * 0.08), '#111');
    seg(g, cx, cy, cx + Math.cos(am) * r * 0.76, cy + Math.sin(am) * r * 0.76, Math.max(1.8, r * 0.05), '#111');
    if (o.sec !== undefined) { var as = o.sec / 60 * TAU - PI / 2; seg(g, cx, cy, cx + Math.cos(as) * r * 0.82, cy + Math.sin(as) * r * 0.82, 1.2, '#a01818'); }
    circle(g, cx, cy, 3, '#111');
    g.fillStyle = K.lin(g, cx - r, cy - r, cx + r, cy + r, ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)']); circle(g, cx, cy, r, g.fillStyle);
  }
  // 管道（水平/竖直），带法兰
  function pipeH(g, q, x0, x1, y, d, col) { g.fillStyle = K.lin(g, 0, y - d / 2, 0, y + d / 2, [K.shade(col, -0.5), K.shade(col, 0.25), col, K.shade(col, -0.6)]); g.fillRect(x0, y - d / 2, x1 - x0, d); }
  function pipeV(g, q, x, y0, y1, d, col) { g.fillStyle = cylGrad(g, x - d / 2, d, col); g.fillRect(x - d / 2, y0, d, y1 - y0); }
  function flangeV(g, x, y, d, col) { g.fillStyle = cylGrad(g, x - d * 0.75, d * 1.5, col); g.fillRect(x - d * 0.75, y - 5, d * 1.5, 10); }
  // 天花：裸露的木梁 + 板
  function ceilBeams(g, q, h, o) {
    o = o || {};
    rect(g, 0, 0, W, h, o.col || '#1e1410');
    if (q.tex > 0) texRect(g, q, 0, 0, W, h, '#1e1410', TX.woodDH, 0, 0, 1, 1, 0.55);
    if (o.beams !== false) for (var i = 0; i < 3; i++) { var by = h * (0.18 + i * 0.3); rect(g, 0, by, W, h * 0.12, '#120c08'); rect(g, 0, by + h * 0.12, W, 2, hi(0.05)); }
    g.fillStyle = K.lin(g, 0, 0, 0, h, [lo(0.55), lo(0.2)]); g.fillRect(0, 0, W, h);
    rect(g, 0, h - 10, W, 10, o.trim || '#2a1c14'); rect(g, 0, h, W, 5, lo(0.4));
  }
  // 后墙：上半（砖或灰泥）+ 墙裙 + 踢脚；返回分界
  function backWall(g, q, R, o) {
    o = o || {};
    var top = o.top || 60, dTop = o.dado === undefined ? R.base - 230 : o.dado;
    if (o.upper === 'plaster') {
      texRect(g, q, 0, top, W, R.base - top, o.wallCol || '#c4bca8', o.wallT || TX.plaster);
      g.fillStyle = K.lin(g, 0, top, 0, R.base, [[0, lo(0.28)], [0.4, lo(0.05)], [1, lo(0.12)]]); g.fillRect(0, top, W, R.base - top);
      if (o.peel) peelWall(g, q, 0, top + 40, W, (dTop || R.base) - top - 80, M(q, 2, o.peel, o.peel + 3), o.seed || 91);
      weather(g, q, 0, top, W, (dTop || R.base) - top, { seed: (o.seed || 91) + 1, wet: 0.08, efflor: false });
    } else {
      brickWall(g, q, 0, top, W, R.base - top, { seed: o.seed || 91, wet: o.wet, moss: o.moss, t: o.wallT });
      g.fillStyle = K.lin(g, 0, top, 0, R.base, [[0, lo(0.3)], [0.4, lo(0.04)], [1, lo(0.1)]]); g.fillRect(0, top, W, R.base - top);
    }
    if (dTop) dado(g, q, 0, dTop, W, R.base - dTop, { col: o.dadoCol, t: o.dadoT, line: o.dadoLine, seed: (o.seed || 91) + 5, kickCol: o.kickCol, noPeel: o.dadoNoPeel });
    else { rect(g, 0, R.base - 14, W, 14, '#2a2420'); rect(g, 0, R.base - 14, W, 1.5, hi(0.1)); }
    if (q.light >= 1) K.ao(g, 0, top, W, 140, 110, 0.4, 't');
    return { top: top, dado: dTop };
  }
  function floorAO(g, q, R, a) { if (q.light >= 1) { g.fillStyle = K.lin(g, 0, R.base - 30, 0, R.base + 40, [lo(0), lo(a || 0.4), lo(0)]); g.fillRect(0, R.base - 30, W, 70); } }

  /* ================================================================
   * 中央看守所 rotunda（审判全景；圆柱投影、镜像连续）+ memorial / dark
   * ================================================================ */
  function rC(x) { return Math.cos(x / W * TAU); }
  function rS(x) { return Math.sin(x / W * TAU); }
  function rSc(x) { return 1 + 0.17 * rC(x); }
  function rBase(x) { return 628 + 34 * rC(x); }
  function rY(x, u) { return rBase(x) - u * rSc(x); }
  function cband(g, f0, f1, n, xa, xb) {
    n = n || 48; xa = xa === undefined ? 0 : xa; xb = xb === undefined ? W : xb;
    g.beginPath();
    for (var i = 0; i <= n; i++) { var x = lerp(xa, xb, i / n); if (i) g.lineTo(x, f0(x)); else g.moveTo(x, f0(x)); }
    for (i = n; i >= 0; i--) { var x2 = lerp(xa, xb, i / n); g.lineTo(x2, f1(x2)); }
    g.closePath();
  }
  function ub(g, u0, u1, n, xa, xb) { cband(g, function (x) { return rY(x, u0); }, function (x) { return rY(x, u1); }, n, xa, xb); }
  var RG = [192, 576, 960, 1344, 1728];           // 一舍～五舍的铁栅门
  var RP = [0, 384, 768, 1152, 1536, 1920];       // 壁柱（两端落在镜像缝上）
  var RNUM = ['一', '二', '三', '四', '五'];
  var RCH = [0, 274, 549, 823, 1097, 1371, 1646, 1920];   // 十四把椅子（两端各半把，与镜像拼成整把）
  // 门的局部坐标：s∈[-1,1] 横向，u 高度；横向元素随圆柱弯曲
  function gp(gx, s, u, hw) { var x = gx + s * (hw || 100) * rSc(gx); return [x, rY(x, u)]; }
  function gatePath(g, gx, s0, s1, u0, spring, crown, n) {
    n = n || 18; g.beginPath();
    var p = gp(gx, s0, u0); g.moveTo(p[0], p[1]);
    p = gp(gx, s0, spring); g.lineTo(p[0], p[1]);
    for (var i = 0; i <= n; i++) {
      var s = lerp(s0, s1, i / n), t = (s - (s0 + s1) / 2) / ((s1 - s0) / 2);
      var u = spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - t * t));
      p = gp(gx, s, u); g.lineTo(p[0], p[1]);
    }
    p = gp(gx, s1, u0); g.lineTo(p[0], p[1]); g.closePath();
  }
  function archU(t, spring, crown) { return spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - t * t)); }
  // 铁栅后面的舍房走廊纵深（两层挑空、牢门、二楼铁走廊、尽头的高窗）
  function wingView(g, q, gx, idx, lit) {
    var sc = rSc(gx), cx = gx, by = rBase(gx), hw = 100 * sc, top = rY(gx, 385);
    var vy = rY(gx, 150), kF = 0.13, rnd = K.rng(5100 + idx);
    function P(x, y, k) { return [cx + (x - cx) * k, vy + (y - vy) * k]; }
    var L = cx - hw * 1.02, R = cx + hw * 1.02, T = top - 10, B = by + 4;
    // 天花与墙
    var fl = [L, B, R, B, P(R, B, kF)[0], P(R, B, kF)[1], P(L, B, kF)[0], P(L, B, kF)[1]];
    g.fillStyle = K.lin(g, 0, vy, 0, B, ['#3a3836', '#24221f']); g.fillRect(L, T, R - L, B - T);
    var lw = [L, T, P(L, T, kF)[0], P(L, T, kF)[1], P(L, B, kF)[0], P(L, B, kF)[1], L, B];
    var rw = [R, T, R, B, P(R, B, kF)[0], P(R, B, kF)[1], P(R, T, kF)[0], P(R, T, kF)[1]];
    K.poly(g, lw); texFill(g, q, '#3a1e18', TX.brickS); fillP(g, lw, K.lin(g, L, 0, cx, 0, [lo(0.25), lo(0.55)]));
    K.poly(g, rw); texFill(g, q, '#3a1e18', TX.brickS); fillP(g, rw, K.lin(g, R, 0, cx, 0, [lo(0.3), lo(0.6)]));
    K.poly(g, fl); texFill(g, q, '#3a3a38', TX.concrete); fillP(g, fl, K.lin(g, 0, B, 0, vy, [lo(0.35), 'rgba(160,170,190,0.08)']));
    fillP(g, [L, T, R, T, P(R, T, kF)[0], P(R, T, kF)[1], P(L, T, kF)[0], P(L, T, kF)[1]], '#141210');
    // 尽头的墙与高窗（百叶窗缝里透进的雨天的光）
    var e0 = P(L, T, kF), e1 = P(R, B, kF);
    rect(g, e0[0], e0[1], e1[0] - e0[0], e1[1] - e0[1], '#2a2422');
    var ww = (e1[0] - e0[0]) * 0.34, wx = cx - ww / 2, wy = e0[1] + (e1[1] - e0[1]) * 0.18, wh = (e1[1] - e0[1]) * 0.3;
    rect(g, wx, wy, ww, wh, '#8a96aa');
    if (q.model >= 1) for (var sl = 1; sl < 6; sl++) rect(g, wx, wy + wh * sl / 6, ww, Math.max(1, wh / 14), 'rgba(40,36,34,0.7)');
    // 二楼铁走廊（两侧）与栏杆
    var cu = by - (by - top) * 0.52;
    for (var sd = 0; sd < 2; sd++) {
      var X = sd ? R : L, X2 = sd ? R - hw * 0.34 : L + hw * 0.34;
      var a = P(X, cu, 1), b = P(X2, cu, 1), c2 = P(X2, cu, kF * 1.04), d = P(X, cu, kF * 1.04);
      fillP(g, [a[0], a[1], b[0], b[1], c2[0], c2[1], d[0], d[1]], '#16181a');
      var r0 = P(X2, cu - 34 * sc, 1), r1 = P(X2, cu - 34 * sc, kF * 1.04);
      seg(g, r0[0], r0[1], r1[0], r1[1], 2, 'rgba(120,120,116,0.5)');
      seg(g, b[0], b[1], c2[0], c2[1], 3, 'rgba(90,90,88,0.6)');
      if (q.model >= 1) for (var bs = 0; bs < 8; bs++) { var kk = 1 / (1 + bs * 0.9), p0 = P(X2, cu, kk), p1 = P(X2, cu - 34 * sc, kk); if (kk < kF) break; seg(g, p0[0], p0[1], p1[0], p1[1], 1.2, 'rgba(90,90,88,0.5)'); }
      // 牢门（一楼与二楼）
      for (var dI = 0; dI < M(q, 3, 5, 7); dI++) {
        var k0 = 1 / (1.25 + dI * 0.95), k1 = 1 / (1.25 + dI * 0.95 + 0.42);
        if (k1 < kF) break;
        for (var fl2 = 0; fl2 < 2; fl2++) {
          var yt = fl2 ? top + (cu - top) * 0.18 : cu + (by - cu) * 0.16, yb = fl2 ? cu - 4 : by;
          var p0a = P(X, yt, k0), p1a = P(X, yt, k1), p1b = P(X, yb, k1), p0b = P(X, yb, k0);
          fillP(g, [p0a[0], p0a[1], p1a[0], p1a[1], p1b[0], p1b[1], p0b[0], p0b[1]], rnd() < 0.15 && lit ? 'rgba(150,120,80,0.6)' : '#1c2420');
        }
      }
    }
    // 走廊的灯泡
    var bulbs = [];
    for (var bI = 0; bI < 3; bI++) { var kb = 1 / (1.6 + bI * 1.6), bp = P(cx, T + 30 * sc, kb); bulbs.push(bp); circle(g, bp[0], bp[1], Math.max(1.5, 5 * kb * sc), lit ? '#ffe2a0' : '#5a5040'); }
    // 整体压暗（远处更暗）
    g.fillStyle = K.rad(g, cx, vy, 4, hw * 1.4, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)']); g.fillRect(L, T, R - L, B - T);
    return { bulbs: bulbs, win: [wx + ww / 2, wy + wh / 2, ww] };
  }
  function rotGate(g, q, gx, idx, lit) {
    var hw = 100, spring = 292, crown = 385;
    // 拱圈（立砌砖）与门洞的厚度
    gatePath(g, gx, -1.2, 1.2, 0, spring, crown + 28, 22);
    texFill(g, q, '#6a2c1c', TX.brickS); g.fillStyle = lo(0.12); g.fill();
    if (q.model >= 1) {
      var nv = 23;
      for (var v = 0; v <= nv; v++) {
        var t = -1 + 2 * v / nv, a = gp(gx, t, archU(t, spring, crown)), b = gp(gx, t * 1.2, archU(t, spring, crown + 28));
        seg(g, a[0], a[1], b[0], b[1], 1.6, 'rgba(46,36,30,0.75)');
      }
      // 拱心石（花岗岩）
      var k0 = gp(gx, -0.11, crown - 4), k1 = gp(gx, 0.11, crown - 4), k2 = gp(gx, 0.14, crown + 34), k3 = gp(gx, -0.14, crown + 34);
      fillP(g, [k0[0], k0[1], k1[0], k1[1], k2[0], k2[1], k3[0], k3[1]], '#8a8680');
      fillP(g, [k0[0], k0[1], k1[0], k1[1], k1[0], k1[1] - 3, k0[0], k0[1] - 3], lo(0.3));
    }
    // 门洞里：走廊纵深
    g.save(); gatePath(g, gx, -1, 1, -2, spring, crown, 20); g.clip();
    var WV = wingView(g, q, gx, idx, lit);
    // 门洞内侧的厚度阴影
    if (q.light >= 1) { var a0 = gp(gx, -1, 0), a1 = gp(gx, 1, crown); K.ao(g, a0[0], a1[1], a1[0] - a0[0], a0[1] - a1[1], 40, 0.6, 'tlr'); }
    // 铁栅：竖条 + 三道横带 + 顶部的番号铁板
    var sc = rSc(gx), nb = 13;
    for (var i = 0; i <= nb; i++) {
      var s = -0.92 + 1.84 * i / nb, pb = gp(gx, s, 0), pt = gp(gx, s, archU(s, spring, crown) + 4);
      var bw = 7 * sc;
      g.fillStyle = cylGrad(g, pb[0] - bw / 2, bw, '#2a3230'); g.fillRect(pb[0] - bw / 2, pt[1], bw, pb[1] - pt[1]);
    }
    var bandsU = [[30, 44], [150, 166], [262, 292]];
    for (var bI = 0; bI < bandsU.length; bI++) {
      var u0 = bandsU[bI][0], u1 = bandsU[bI][1];
      cband(g, function (x) { return rY(x, u1); }, function (x) { return rY(x, u0); }, 12, gx - 100 * sc, gx + 100 * sc);
      if (bI === 2) { texFill(g, q, '#1e2422', TX.iron); g.fillStyle = lo(0.2); g.fill(); }
      else { g.fillStyle = '#26302c'; g.fill(); }
      cband(g, function (x) { return rY(x, u1); }, function (x) { return rY(x, u1 - 2); }, 12, gx - 100 * sc, gx + 100 * sc); g.fillStyle = hi(0.14); g.fill();
    }
    // 门扇的缝、锁箱
    var d0 = gp(gx, 0.34, 0), d1 = gp(gx, 0.34, 292);
    seg(g, d0[0], d0[1], d1[0], d1[1], 3, '#141816');
    var lb = gp(gx, 0.42, 120);
    rect(g, lb[0] - 12 * sc, lb[1] - 26 * sc, 30 * sc, 46 * sc, '#1e2422'); rect(g, lb[0] - 12 * sc, lb[1] - 26 * sc, 30 * sc, 2, hi(0.15));
    circle(g, lb[0] + 3 * sc, lb[1] - 2 * sc, 3.5 * sc, '#080808');
    // 番号（白漆）
    var np = gp(gx, 0, 277);
    K.text(g, RNUM[idx], np[0], np[1] + 1, 26 * sc, 'rgba(230,226,214,0.92)', { weight: 'bold' });
    g.restore();
    // 门槛（花岗岩）
    cband(g, function (x) { return rY(x, 0) + 8; }, function (x) { return rY(x, 6); }, 10, gx - 112 * sc, gx + 112 * sc);
    g.fillStyle = '#5a5854'; g.fill();
    return WV;
  }
  function rotPilaster(g, q, px) {
    var sc = rSc(px), hw = 30 * sc, x0 = px - hw, x1 = px + hw;
    g.beginPath(); g.moveTo(x0, rY(x0, 400)); g.lineTo(x1, rY(x1, 400)); g.lineTo(x1, rY(x1, 0)); g.lineTo(x0, rY(x0, 0)); g.closePath();
    texFill(g, q, '#7a3424', TX.brickS, px * 0.3, 0);
    g.fillStyle = K.lin(g, x0, 0, x1, 0, [lo(0.35), hi(0.06), lo(0.1), lo(0.45)]); g.fill();
    // 石制柱础与柱头
    var parts = [[0, 34, '#4a4744'], [318, 336, '#5e5a54'], [336, 346, '#3e3c38']];
    for (var i = 0; i < parts.length; i++) {
      var e = i === 0 ? 6 : 10;
      cband(g, function (x) { return rY(x, parts[i][1]); }, function (x) { return rY(x, parts[i][0]); }, 4, x0 - e, x1 + e);
      g.fillStyle = parts[i][2]; g.fill();
      cband(g, function (x) { return rY(x, parts[i][1]); }, function (x) { return rY(x, parts[i][1]) + 2; }, 4, x0 - e, x1 + e); g.fillStyle = hi(0.18); g.fill();
    }
  }
  // 回廊下的铸铁托架
  function rotBracket(g, q, px) {
    var sc = rSc(px), yT = rY(px, 386), yB = rY(px, 318);
    g.beginPath(); g.moveTo(px - 9 * sc, yT); g.lineTo(px + 9 * sc, yT); g.lineTo(px + 4 * sc, yB + 10 * sc); g.quadraticCurveTo(px, yB - 4 * sc, px - 4 * sc, yB + 10 * sc); g.closePath();
    g.fillStyle = K.lin(g, px - 9 * sc, 0, px + 9 * sc, 0, ['#0e1010', '#2e3432', '#121414']); g.fill();
    if (q.model >= 1) { g.beginPath(); g.arc(px, yB + 14 * sc, 6 * sc, 0, TAU); stroke(g, 2.2 * sc, '#141616'); rect(g, px - 12 * sc, yT - 4, 24 * sc, 5, '#1a1d1e'); }
  }
  function rotChair(g, q, cx, fy, s) {
    var w = 120 * s, seatY = fy - 92 * s, backT = fy - 210 * s;
    if (q.light >= 1) K.contact(g, cx, fy, w * 0.7, 12 * s, 0.55);
    // 后腿
    rect(g, cx - w * 0.42, backT + 8 * s, 9 * s, fy - backT - 14 * s, '#1a0e08'); rect(g, cx + w * 0.42 - 9 * s, backT + 8 * s, 9 * s, fy - backT - 14 * s, '#1a0e08');
    // 靠背（两根横档 + 竖条）
    g.beginPath(); g.rect(cx - w * 0.45, backT, w * 0.9, 34 * s); texFill(g, q, '#3a2212', TX.woodMH);
    g.fillStyle = K.lin(g, 0, backT, 0, backT + 34 * s, [hi(0.14), lo(0.3)]); g.fillRect(cx - w * 0.45, backT, w * 0.9, 34 * s);
    rect(g, cx - w * 0.45, backT + 62 * s, w * 0.9, 12 * s, '#2e1a0c');
    for (var i = 1; i < 4; i++) rect(g, cx - w * 0.45 + w * 0.9 * i / 4 - 3 * s, backT + 34 * s, 6 * s, 28 * s, '#2a180c');
    // 椅背上的番号纸条（白纸，字在背面）
    if (q.model >= 1) { rect(g, cx - 16 * s, backT + 8 * s, 32 * s, 16 * s, 'rgba(226,220,204,0.85)'); rect(g, cx - 16 * s, backT + 8 * s, 32 * s, 2, lo(0.15)); }
    // 座面（看得到一点顶面）
    fillP(g, [cx - w * 0.5, seatY, cx + w * 0.5, seatY, cx + w * 0.44, seatY - 16 * s, cx - w * 0.44, seatY - 16 * s], '#4a2c16');
    if (q.tex > 0) { K.poly(g, [cx - w * 0.5, seatY, cx + w * 0.5, seatY, cx + w * 0.44, seatY - 16 * s, cx - w * 0.44, seatY - 16 * s]); texFill(g, q, '#4a2c16', TX.woodMH, 0, 0, 1, 1, 0.7); }
    rect(g, cx - w * 0.5, seatY, w, 12 * s, '#2a180a'); rect(g, cx - w * 0.5, seatY, w, 1.6, hi(0.3));
    // 前腿 + 横撑
    for (var l = 0; l < 2; l++) { var lx = l ? cx + w * 0.44 - 11 * s : cx - w * 0.44; g.fillStyle = cylGrad(g, lx, 11 * s, '#2a1a0c'); g.fillRect(lx, seatY + 10 * s, 11 * s, fy - seatY - 10 * s); }
    rect(g, cx - w * 0.4, fy - 34 * s, w * 0.8, 6 * s, '#1e120a');
  }
  // 杜鹃钟（屋形、胡桃木；屋檐下的小门、钟摆上的雏菊、两只松果砝码）
  function cuckooClock(g, q, cx, top, s, o) {
    o = o || {};
    var bw = 150 * s, bt = top + 66 * s, bb = top + 214 * s, ry = top + 74 * s;
    var wal = '#3e2414', walD = '#24140a';
    wallShadow(g, q, cx - bw / 2 - 16, top, bw + 32, bb - top + 40, 0.45);
    // 链与砝码、钟摆（在钟体后面先画）
    var chainX = [cx - 30 * s, cx + 30 * s], wy = [bb + 150 * s, bb + 196 * s];
    for (var c = 0; c < 2; c++) {
      seg(g, chainX[c], bb, chainX[c], wy[c], 1.8 * s, '#8a7a4a');
      if (q.model >= 1) for (var k = bb + 6; k < wy[c]; k += 7 * s) ell(g, chainX[c], k, 1.6 * s, 2.6 * s, '#b8a060');
      // 松果砝码
      var px = chainX[c], py = wy[c];
      g.fillStyle = K.lin(g, px - 14 * s, 0, px + 14 * s, 0, ['#2a1a0c', '#6a4a26', '#3a2412', '#160c06']);
      g.beginPath(); g.moveTo(px - 12 * s, py); g.quadraticCurveTo(px - 15 * s, py + 34 * s, px, py + 54 * s); g.quadraticCurveTo(px + 15 * s, py + 34 * s, px + 12 * s, py); g.closePath(); g.fill();
      if (q.model >= 1) for (var r = 0; r < 5; r++) { var yy = py + 6 * s + r * 9 * s; seg(g, px - 11 * s + r, yy, px + 11 * s - r, yy + 4 * s, 1.2, 'rgba(20,10,4,0.7)'); }
      rect(g, px - 6 * s, py - 4 * s, 12 * s, 6 * s, '#8a7a4a');
    }
    // 钟摆（叶形摆锤，上面刻着一朵小雏菊）
    var pendY = bb + 118 * s, pendX = cx + (o.swing || 0) * s;
    seg(g, cx, bb, pendX, pendY - 22 * s, 3 * s, '#2a1a0c');
    g.fillStyle = K.rad(g, pendX - 6 * s, pendY - 6 * s, 2, 26 * s, ['#7a5230', '#4a2c16', '#24140a']);
    g.beginPath(); g.arc(pendX, pendY, 22 * s, 0, TAU); g.fill();
    if (q.model >= 1) {
      for (var p = 0; p < 8; p++) { var a = p / 8 * TAU; ell(g, pendX + Math.cos(a) * 8 * s, pendY + Math.sin(a) * 8 * s, 4 * s, 4 * s, 'rgba(210,190,150,0.55)'); }
      circle(g, pendX, pendY, 4 * s, 'rgba(220,180,80,0.8)');
    }
    // 钟体
    g.beginPath(); g.rect(cx - bw / 2, bt, bw, bb - bt); texFill(g, q, wal, TX.woodD);
    g.fillStyle = K.lin(g, cx - bw / 2, 0, cx + bw / 2, 0, [lo(0.35), hi(0.06), lo(0.05), lo(0.45)]); g.fillRect(cx - bw / 2, bt, bw, bb - bt);
    // 底部雕花托（叶片）
    g.beginPath(); g.moveTo(cx - bw / 2 - 8 * s, bb); g.lineTo(cx + bw / 2 + 8 * s, bb); g.quadraticCurveTo(cx + bw * 0.3, bb + 26 * s, cx, bb + 22 * s); g.quadraticCurveTo(cx - bw * 0.3, bb + 26 * s, cx - bw / 2 - 8 * s, bb); g.closePath();
    g.fillStyle = walD; g.fill();
    // 屋顶（两坡 + 屋脊 + 鸟形顶饰）
    g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + bw / 2 + 26 * s, ry); g.lineTo(cx + bw / 2 + 18 * s, ry + 12 * s); g.lineTo(cx, top + 16 * s); g.lineTo(cx - bw / 2 - 18 * s, ry + 12 * s); g.lineTo(cx - bw / 2 - 26 * s, ry); g.closePath();
    g.fillStyle = K.lin(g, 0, top, 0, ry + 12 * s, ['#5a3a20', '#2a1a0c']); g.fill();
    if (q.model >= 1) for (var sh = 1; sh < 7; sh++) { var t = sh / 7; seg(g, cx - (bw / 2 + 22 * s) * t, top + (ry - top) * t + 6 * s, cx + (bw / 2 + 22 * s) * t, top + (ry - top) * t + 6 * s, 1, 'rgba(0,0,0,0.25)'); }
    // 山墙的雕叶
    g.fillStyle = walD;
    g.beginPath(); g.moveTo(cx, top + 18 * s); g.lineTo(cx + bw / 2, bt); g.lineTo(cx - bw / 2, bt); g.closePath(); g.fill();
    if (q.model >= 1) for (var lf = 0; lf < 6; lf++) { var lx = cx + (lf - 2.5) * 22 * s, ly = bt - 8 * s - (2.5 - Math.abs(lf - 2.5)) * 8 * s; ell(g, lx, ly, 10 * s, 5 * s, '#5a3a1e'); seg(g, lx - 8 * s, ly, lx + 8 * s, ly, 1, lo(0.4)); }
    // 小鸟门（关着的两扇）
    var dx = cx - 15 * s, dy = top + 30 * s, dw = 30 * s, dh = 26 * s;
    rect(g, dx - 3 * s, dy - 3 * s, dw + 6 * s, dh + 6 * s, '#1a0e06');
    rect(g, dx, dy, dw / 2 - 0.5, dh, '#6a4426'); rect(g, dx + dw / 2 + 0.5, dy, dw / 2 - 0.5, dh, '#5a3a20');
    circle(g, dx + dw / 2 - 3 * s, dy + dh / 2, 1.6 * s, '#c8a050'); circle(g, dx + dw / 2 + 3 * s, dy + dh / 2, 1.6 * s, '#c8a050');
    // 钟面
    var fx = cx, fy = top + 134 * s, fr = 46 * s;
    circle(g, fx, fy, fr + 10 * s, '#2a180a');
    if (q.model >= 1) for (var cv = 0; cv < 16; cv++) { var ca = cv / 16 * TAU; ell(g, fx + Math.cos(ca) * (fr + 6 * s), fy + Math.sin(ca) * (fr + 6 * s), 5 * s, 3 * s, '#4a2e18'); }
    g.fillStyle = K.rad(g, fx - fr * 0.3, fy - fr * 0.3, 2, fr, ['#f2ead4', '#dcd0b0', '#b8a882']); circle(g, fx, fy, fr, g.fillStyle);
    for (var n = 0; n < 12; n++) { var na = n / 12 * TAU - PI / 2; seg(g, fx + Math.cos(na) * fr * 0.74, fy + Math.sin(na) * fr * 0.74, fx + Math.cos(na) * fr * 0.9, fy + Math.sin(na) * fr * 0.9, n % 3 ? 1.6 : 3.2, '#2a1e14'); }
    var hh = o.hh === undefined ? 11 : o.hh, mm = o.mm === undefined ? 56 : o.mm;
    var ah = (hh + mm / 60) / 12 * TAU - PI / 2, am = mm / 60 * TAU - PI / 2;
    g.strokeStyle = '#1a1208'; g.lineCap = 'round';
    seg(g, fx, fy, fx + Math.cos(ah) * fr * 0.48, fy + Math.sin(ah) * fr * 0.48, 4 * s, '#1a1208');
    seg(g, fx, fy, fx + Math.cos(am) * fr * 0.74, fy + Math.sin(am) * fr * 0.74, 2.6 * s, '#1a1208');
    g.lineCap = 'butt';
    circle(g, fx, fy, 3.5 * s, '#c8a050');
    g.fillStyle = K.lin(g, fx - fr, fy - fr, fx + fr, fy + fr, ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']); circle(g, fx, fy, fr, g.fillStyle);
    // 屋檐高光
    seg(g, cx - bw / 2 - 26 * s, ry, cx, top, 1.5, hi(0.25));
    return { x: cx, y: fy, r: fr, top: top, bot: wy[1] + 54 * s };
  }
  // 铸铁环形吊灯
  function ringChandelier(g, q, cx, cy, lit) {
    var rx = 92, ry = 18, nb = 8, bulbs = [];
    seg(g, cx, 0, cx, cy - 70, 4, '#141210');
    for (var c = -1; c <= 1; c++) seg(g, cx, cy - 70, cx + c * rx * 0.92, cy - (c ? 2 : -ry), 1.6, '#1a1816');
    circle(g, cx, cy - 70, 7, '#2a2622');
    // 后半个环
    g.beginPath(); g.ellipse ? g.ellipse(cx, cy, rx, ry, 0, PI, TAU) : g.arc(cx, cy, rx, PI, TAU); stroke(g, 5, '#1a1816');
    for (var i = 0; i < nb; i++) {
      var a = i / nb * TAU + 0.2, bx = cx + Math.cos(a) * rx, by = cy + Math.sin(a) * ry, front = Math.sin(a) > 0;
      bulbs.push({ x: bx, y: by + 18, f: front });
    }
    bulbs.sort(function (a, b) { return a.y - b.y; });
    for (var j = 0; j < bulbs.length; j++) {
      var B = bulbs[j];
      if (B.f) continue;
      seg(g, B.x, B.y - 18, B.x, B.y - 8, 2, '#1a1816');
      g.beginPath(); g.moveTo(B.x - 6, B.y - 8); g.lineTo(B.x + 6, B.y - 8); g.lineTo(B.x + 14, B.y + 4); g.lineTo(B.x - 14, B.y + 4); g.closePath(); g.fillStyle = 'rgba(220,214,196,0.85)'; g.fill();
      ell(g, B.x, B.y + 8, 5, 6, lit ? '#fff0c4' : '#6a6458');
    }
    g.beginPath(); g.ellipse ? g.ellipse(cx, cy, rx, ry, 0, 0, PI) : g.arc(cx, cy, rx, 0, PI); stroke(g, 6, '#24201c');
    g.beginPath(); g.ellipse ? g.ellipse(cx, cy - 2, rx, ry, 0, 0.2, PI - 0.2) : g.arc(cx, cy, rx, 0.2, PI - 0.2); stroke(g, 1.5, hi(0.25));
    for (var k = 0; k < bulbs.length; k++) {
      var F = bulbs[k];
      if (!F.f) continue;
      seg(g, F.x, F.y - 18, F.x, F.y - 8, 2, '#1a1816');
      g.beginPath(); g.moveTo(F.x - 7, F.y - 8); g.lineTo(F.x + 7, F.y - 8); g.lineTo(F.x + 17, F.y + 6); g.lineTo(F.x - 17, F.y + 6); g.closePath();
      g.fillStyle = K.lin(g, 0, F.y - 8, 0, F.y + 6, ['#e8e2d0', '#b8b0a0']); g.fill();
      ell(g, F.x, F.y + 11, 6, 7, lit ? '#fff4d0' : '#6a6458');
    }
    // 中心的铸铁花饰
    if (q.model >= 1) { circle(g, cx, cy + 2, 12, '#1e1a16'); ell(g, cx, cy + 22, 6, 12, '#1e1a16'); }
    return { x: cx, y: cy, bulbs: bulbs, lit: lit };
  }
  function chandelierGlow(g, q, C, a) {
    if (!C.lit) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < C.bulbs.length; i++) { var B = C.bulbs[i]; g.fillStyle = K.rad(g, B.x, B.y + 9, 0, 16, ['rgba(255,250,225,' + a + ')', 'rgba(255,200,120,0)']); g.fillRect(B.x - 16, B.y - 7, 32, 32); }
    g.restore();
    K.glow(g, C.x, C.y + 10, 170, '#ffd090', a * 0.5);
    haze(g, q, C.x, C.y + 20, 420, '#e8b878', a * 0.16);
  }
  // 看守台（八角形的高台，木栏围着）
  function watchPlatform(g, q, lit) {
    var x0 = 690, x1 = 1230, fx0 = 770, fx1 = 1150, top = 524, bot = 690, cx = 960;
    if (q.light >= 1) K.contact(g, cx, bot + 4, 330, 26, 0.6);
    // 台面（看得到一点顶面）
    fillP(g, [x0, top - 4, fx0, top + 8, fx1, top + 8, x1, top - 4, x1 - 40, top - 22, x0 + 40, top - 22], '#3a2614');
    if (q.tex > 0) { K.poly(g, [x0, top - 4, fx0, top + 8, fx1, top + 8, x1, top - 4, x1 - 40, top - 22, x0 + 40, top - 22]); texFill(g, q, '#3a2614', TX.woodMH, 0, 0, 1, 1, 0.6); }
    // 台上的值班桌（栏杆后面）
    var dT = 452;
    g.beginPath(); g.rect(850, dT, 220, top - dT - 10); texFill(g, q, '#3a2210', TX.woodD); g.fillStyle = lo(0.35); g.fillRect(850, dT, 220, top - dT - 10);
    fillP(g, [842, dT, 1078, dT, 1068, dT - 10, 852, dT - 10], '#5a3a1e');
    rect(g, 842, dT, 236, 6, '#2a180a');
    // 桌上：日志与台灯
    fillP(g, [900, dT - 4, 980, dT - 4, 974, dT - 11, 906, dT - 11], '#e8e0c8');
    seg(g, 940, dT - 4, 940, dT - 11, 1, lo(0.4));
    var lampX = 1030;
    seg(g, lampX, dT - 10, lampX, dT - 50, 3, '#8a7a50');
    g.beginPath(); g.moveTo(lampX - 22, dT - 46); g.quadraticCurveTo(lampX, dT - 64, lampX + 22, dT - 46); g.closePath(); g.fillStyle = '#1e4a32'; g.fill();
    if (lit) ell(g, lampX, dT - 46, 18, 3, '#fff0c0');
    // 正面与两个斜面
    g.beginPath(); g.rect(fx0, top + 8, fx1 - fx0, bot - top - 8); texFill(g, q, '#3a2210', TX.woodD);
    g.fillStyle = K.lin(g, 0, top, 0, bot, [hi(0.06), lo(0.3)]); g.fillRect(fx0, top + 8, fx1 - fx0, bot - top - 8);
    var sideL = [x0, top - 4, fx0, top + 8, fx0, bot, x0, bot - 14], sideR = [fx1, top + 8, x1, top - 4, x1, bot - 14, fx1, bot];
    K.poly(g, sideL); texFill(g, q, '#3a2210', TX.woodD); fillP(g, sideL, lo(0.35));
    K.poly(g, sideR); texFill(g, q, '#3a2210', TX.woodD); fillP(g, sideR, lo(0.45));
    // 镶板
    if (q.model >= 1) {
      for (var p = 0; p < 4; p++) { var px = fx0 + 16 + p * (fx1 - fx0 - 32) / 4; groove(g, px + 6, top + 30, (fx1 - fx0 - 32) / 4 - 12, bot - top - 60, 4, 0.4); }
    }
    rect(g, fx0, top + 8, fx1 - fx0, 8, '#2a180a'); rect(g, fx0, top + 8, fx1 - fx0, 1.6, hi(0.3));
    rect(g, fx0, bot - 14, fx1 - fx0, 14, '#1a0e06');
    // 正面的木台阶
    for (var st = 0; st < 3; st++) {
      var sy = top + 70 + st * 38, sw = 150 + st * 20;
      fillP(g, [cx - sw / 2, sy, cx + sw / 2, sy, cx + sw / 2 + 8, sy + 8, cx - sw / 2 - 8, sy + 8], '#5a3a20');
      g.beginPath(); g.rect(cx - sw / 2 - 8, sy + 8, sw + 16, 30); texFill(g, q, '#3a2210', TX.woodDH); g.fillStyle = lo(0.3); g.fillRect(cx - sw / 2 - 8, sy + 8, sw + 16, 30);
      rect(g, cx - sw / 2 - 8, sy + 8, sw + 16, 2, hi(0.2));
    }
    // 木栏（扶手 + 车削栏杆）
    var rT = 446, posts = [x0, fx0, cx - 95, cx + 95, fx1, x1];
    function rail(xa, ya, xb, yb) {
      var nb = Math.max(2, Math.round(Math.abs(xb - xa) / 22));
      for (var i = 1; i < nb; i++) {
        var t = i / nb, bx = lerp(xa, xb, t), byT = lerp(ya, yb, t) + 8, byB = lerp(ya, yb, t) + 76;
        g.fillStyle = cylGrad(g, bx - 4, 8, '#3e2412'); g.fillRect(bx - 4, byT, 8, byB - byT);
        if (q.model >= 1) { ell(g, bx, byT + 20, 5.5, 3, '#2a180a'); ell(g, bx, byB - 14, 5.5, 3, '#2a180a'); }
      }
      g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.lineTo(xb, yb + 12); g.lineTo(xa, ya + 12); g.closePath(); g.fillStyle = '#4a2c16'; g.fill();
      seg(g, xa, ya, xb, yb, 1.6, hi(0.3));
    }
    rail(x0 + 10, rT - 8, fx0, rT + 4); rail(fx0, rT + 4, cx - 95, rT + 4); rail(cx + 95, rT + 4, fx1, rT + 4); rail(fx1, rT + 4, x1 - 10, rT - 8);
    for (var k = 0; k < posts.length; k++) {
      var ppx = posts[k], pyT = (k === 0 || k === 5) ? rT - 22 : rT - 10, pyB = (k === 0 || k === 5) ? top - 2 : top + 10;
      g.fillStyle = cylGrad(g, ppx - 8, 16, '#3a2210'); g.fillRect(ppx - 8, pyT, 16, pyB - pyT);
      ell(g, ppx, pyT, 9, 4, '#5a3a1e'); circle(g, ppx, pyT - 6, 6, '#4a2c16');
    }
    return { lamp: lit ? [lampX, dT - 44] : null };
  }
  // 广播喇叭（号角形）
  function hornSpeaker(g, q, x, y, s) {
    rect(g, x - 4 * s, y - 40 * s, 8 * s, 30 * s, '#2a2a28');
    rect(g, x - 18 * s, y - 44 * s, 36 * s, 8 * s, '#3a3a36');
    g.save(); g.translate(x, y); g.rotate(0.5);
    g.fillStyle = K.lin(g, 0, -14 * s, 0, 14 * s, ['#8a8c88', '#c8cac4', '#6a6c68', '#3a3c3a']);
    g.beginPath(); g.moveTo(-26 * s, -9 * s); g.lineTo(10 * s, -10 * s); g.lineTo(52 * s, -30 * s); g.lineTo(52 * s, 30 * s); g.lineTo(10 * s, 10 * s); g.lineTo(-26 * s, 9 * s); g.closePath(); g.fill();
    ell(g, 52 * s, 0, 9 * s, 30 * s, '#2a2c2a'); ell(g, 52 * s, 0, 6 * s, 24 * s, '#121412');
    g.fillStyle = cylGrad(g, -40 * s, 18 * s, '#5a5c58'); K.rr(g, -42 * s, -14 * s, 20 * s, 28 * s, 4 * s); g.fill();
    g.restore();
    // 电线沿墙
    g.beginPath(); g.moveTo(x, y - 40 * s); g.quadraticCurveTo(x + 60 * s, y - 50 * s, x + 140 * s, y - 46 * s); stroke(g, 2, '#141414');
  }
  // 工作灯（三脚架 + 卤素灯头），朝向圆圈中央
  function workLight(g, q, x, fy, dir) {
    var hy = fy - 300;
    if (q.light >= 1) K.contact(g, x, fy, 60, 10, 0.5);
    seg(g, x, hy + 20, x - 46, fy, 3, '#2a2a2a'); seg(g, x, hy + 20, x + 46, fy, 3, '#2a2a2a'); seg(g, x, hy + 20, x + 6, fy + 6, 3, '#1e1e1e');
    seg(g, x, hy + 10, x, fy - 80, 5, '#3a3a3a');
    g.save(); g.translate(x, hy); g.rotate(dir * 0.35);
    rect(g, -26, -20, 52, 40, '#d8b020'); rect(g, -26, -20, 52, 4, hi(0.3));
    rect(g, dir > 0 ? 20 : -30, -16, 10, 32, '#f8f4e0');
    g.restore();
    // 电线拖到地上
    g.beginPath(); g.moveTo(x, fy - 80); g.bezierCurveTo(x + 20, fy - 20, x + 80 * dir, fy + 10, x + 200 * dir, fy + 30); stroke(g, 3, '#141414');
    return { x: x + dir * 22, y: hy };
  }
  // 法要：白布小桌、香炉与三炷线香、三张遗照
  function memorialTable(g, q, cx, ty, dark) {
    var w = 300, legB = H + 10;
    if (q.light >= 1) K.contact(g, cx, ty + 160, 200, 18, 0.5);
    // 白布
    g.beginPath(); g.moveTo(cx - w / 2, ty); g.lineTo(cx + w / 2, ty); g.lineTo(cx + w / 2 + 8, legB); g.lineTo(cx - w / 2 - 8, legB); g.closePath();
    texFill(g, q, '#e8e4da', TX.linen); g.fillStyle = K.lin(g, 0, ty, 0, legB, [hi(0.05), lo(0.25)]); g.fill();
    if (q.model >= 1) for (var f = 0; f < 7; f++) { var fx = cx - w / 2 + 20 + f * (w - 40) / 6; g.fillStyle = K.lin(g, fx - 10, 0, fx + 10, 0, [lo(0), lo(0.12), lo(0)]); g.fillRect(fx - 10, ty + 30, 20, legB - ty - 30); }
    fillP(g, [cx - w / 2, ty, cx + w / 2, ty, cx + w / 2 - 20, ty - 36, cx - w / 2 + 20, ty - 36], '#f2eee6');
    // 三张遗照（黑框、黑缎带）
    var ph = [[cx - 96, ty - 30, 0.95], [cx, ty - 58, 1.05], [cx + 96, ty - 30, 0.95]];
    // 白木的小祭坛（中间的遗照放在高一层）
    rect(g, cx - 44, ty - 60, 88, 30, '#d8ccb0'); rect(g, cx - 44, ty - 60, 88, 3, hi(0.3)); rect(g, cx - 44, ty - 34, 88, 4, lo(0.2));
    for (var i = 0; i < 3; i++) {
      var px = ph[i][0], pb = ph[i][1], s = ph[i][2], pw = 64 * s, phh = 86 * s;
      rect(g, px - pw / 2 + 4, pb - phh + 6, pw, phh, lo(0.3));
      rect(g, px - pw / 2, pb - phh, pw, phh, '#141210');
      g.fillStyle = K.lin(g, 0, pb - phh, 0, pb, ['#8a8680', '#4a4844']); g.fillRect(px - pw / 2 + 6 * s, pb - phh + 6 * s, pw - 12 * s, phh - 12 * s);
      // 人像剪影（头与肩）
      ell(g, px, pb - phh * 0.58, 11 * s, 14 * s, '#2a2826'); g.beginPath(); g.moveTo(px - 24 * s, pb - 6 * s); g.quadraticCurveTo(px, pb - phh * 0.5, px + 24 * s, pb - 6 * s); g.closePath(); g.fillStyle = '#2a2826'; g.fill();
      fillP(g, [px - pw / 2, pb - phh + 14 * s, px - pw / 2 + 14 * s, pb - phh, px - pw / 2 + 24 * s, pb - phh, px - pw / 2, pb - phh + 24 * s], '#050505');
      fillP(g, [px + pw / 2, pb - phh + 14 * s, px + pw / 2 - 14 * s, pb - phh, px + pw / 2 - 24 * s, pb - phh, px + pw / 2, pb - phh + 24 * s], '#050505');
    }
    // 香炉（三足铜炉）与线香
    var bx = cx, by = ty + 6;
    g.fillStyle = K.lin(g, bx - 34, 0, bx + 34, 0, ['#2a1e10', '#8a6a30', '#c8a050', '#5a4220', '#1e140a']);
    g.beginPath(); g.moveTo(bx - 34, by - 30); g.lineTo(bx + 34, by - 30); g.quadraticCurveTo(bx + 34, by, bx, by); g.quadraticCurveTo(bx - 34, by, bx - 34, by - 30); g.closePath(); g.fill();
    ell(g, bx, by - 30, 34, 7, '#3a2a14'); ell(g, bx, by - 31, 28, 5, '#8a8274');
    for (var l = -1; l <= 1; l++) rect(g, bx + l * 22 - 3, by - 4, 6, 10, '#3a2a14');
    var tips = [];
    for (var t = -1; t <= 1; t++) {
      var sx = bx + t * 10, sy0 = by - 32, sy1 = by - 120 - Math.abs(t) * -8;
      seg(g, sx, sy0, sx + t * 3, sy1, 2.2, '#5a6a3a');
      tips.push([sx + t * 3, sy1]);
    }
    return { tips: tips, dark: dark };
  }
  function incenseGlow(g, q, MT, a) {
    for (var i = 0; i < MT.tips.length; i++) {
      var T = MT.tips[i];
      circle(g, T[0], T[1], 3, '#ff5a28');
      K.glow(g, T[0], T[1], 12, '#ffb080', a);
      if (q.light >= 1) K.glow(g, T[0], T[1], 46, '#ff4a1a', a * 0.4);
      if (!MT.dark && q.model >= 1) {
        // 烟
        var r = K.rng(5300 + i);
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        g.strokeStyle = 'rgba(200,200,210,0.16)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(T[0], T[1]);
        var px = T[0], py = T[1];
        for (var k = 0; k < 6; k++) { var nx = px + r.range(-16, 16), ny = py - 34; g.quadraticCurveTo(px + r.range(-22, 22), py - 17, nx, ny); px = nx; py = ny; }
        g.stroke(); g.restore();
      }
    }
  }

  function drawRotunda(g, q, v) {
    setKey(0);
    var i, rnd = K.rng(5001), memorial = v === 'memorial' || v === 'dark', dark = v === 'dark';
    var lampLit = !memorial;
    // ---- 穹顶（木结构：竖向的肋、横向的檩、木板）----
    cband(g, function () { return -2; }, function (x) { return rY(x, 548); });
    texFill(g, q, '#24160c', TX.boards, 0, 0, 1, 1);
    g.fillStyle = K.lin(g, 0, 0, 0, 180, [lo(0.6), lo(0.25)]); g.fill();
    // 天窗（穹顶上的一圈玻璃格，雨天的冷光）
    var SKY = [];
    var nRib = 24, rib = W / nRib;
    for (i = 0; i < nRib; i++) {
      var sx0 = i * rib + rib * 0.18, sx1 = (i + 1) * rib - rib * 0.18, sxm = (sx0 + sx1) / 2;
      if (i % 2 === 0 || rC(sxm) > 0.45) continue;
      var su0 = 640, su1 = 760;
      cband(g, function (x) { return rY(x, su1); }, function (x) { return rY(x, su0); }, 6, sx0, sx1);
      g.fillStyle = K.lin(g, 0, -20, 0, rY(sxm, su0), ['#a8b8cc', '#6e7e94']); g.fill();
      if (q.model >= 1) {
        g.save(); cband(g, function (x) { return rY(x, su1); }, function (x) { return rY(x, su0); }, 6, sx0, sx1); g.clip();
        for (var rs = 0; rs < 10; rs++) { var rx = lerp(sx0, sx1, rnd()), ry = rnd() * rY(sxm, su0); seg(g, rx, ry, rx - 4, ry + 18, 1, 'rgba(230,236,246,0.35)'); }
        seg(g, sxm, -10, sxm, rY(sxm, su0), 3, '#2a2420');
        g.restore();
      }
      cband(g, function (x) { return rY(x, su0) + 4; }, function (x) { return rY(x, su0); }, 6, sx0 - 4, sx1 + 4); g.fillStyle = '#1a120a'; g.fill();
      SKY.push([sxm, Math.max(0, rY(sxm, su0) - 30), sx1 - sx0]);
    }
    // 檩条（横向弧线）
    var purl = [560, 610, 680, 780, 900];
    for (i = 0; i < purl.length; i++) {
      var pu = purl[i];
      cband(g, function (x) { return rY(x, pu + 12); }, function (x) { return rY(x, pu); }); g.fillStyle = '#160e08'; g.fill();
      cband(g, function (x) { return rY(x, pu); }, function (x) { return rY(x, pu) - 1.6; }); g.fillStyle = hi(0.06); g.fill();
    }
    // 肋（竖向）
    for (i = 0; i <= nRib; i++) {
      var bx = i * rib, bw = 16 * rSc(bx), btm = rY(bx, 552);
      g.fillStyle = K.lin(g, bx - bw / 2, 0, bx + bw / 2, 0, ['#0e0804', '#3a2414', '#1a0e06']); g.fillRect(bx - bw / 2, -2, bw, btm + 2);
    }
    // ---- 檐口 ----
    ub(g, 520, 548); texFill(g, q, '#4a2a1a', TX.woodDH); g.fillStyle = lo(0.25); g.fill();
    ub(g, 536, 548); g.fillStyle = '#2a1a10'; g.fill();
    ub(g, 520, 523); g.fillStyle = lo(0.45); g.fill();
    if (q.model >= 1) for (i = 0; i < 96; i++) { var dx = (i + 0.5) * W / 96, dw = 7 * rSc(dx); rect(g, dx - dw / 2, rY(dx, 534), dw, 9 * rSc(dx), '#1a100a'); }
    // ---- 上层墙（回廊后面）----
    ub(g, 400, 520); texFill(g, q, '#5a2618', TX.brick);
    ub(g, 400, 520); g.fillStyle = K.lin(g, 0, 0, 0, 420, [lo(0.55), lo(0.3)]); g.fill();
    // 上层的拱形开口（通往各舍二楼的铁走廊）
    for (i = 0; i < RG.length; i++) {
      var gx = RG[i];
      gatePath(g, gx, -0.55, 0.55, 404, 480, 512, 12); g.fillStyle = '#0e0c0c'; g.fill();
      g.save(); gatePath(g, gx, -0.55, 0.55, 404, 480, 512, 12); g.clip();
      var ip = gp(gx, 0, 450);
      g.fillStyle = K.rad(g, ip[0], ip[1], 2, 60 * rSc(gx), [lampLit ? 'rgba(120,100,80,0.5)' : 'rgba(60,60,70,0.3)', 'rgba(0,0,0,0)']); g.fillRect(ip[0] - 80, ip[1] - 80, 160, 160);
      for (var ib = 0; ib < 6; ib++) { var ibp = gp(gx, -0.5 + ib * 0.2, 404); seg(g, ibp[0], ibp[1], ibp[0], ibp[1] - 120, 3 * rSc(gx), '#1c1e1e'); }
      g.restore();
    }
    // ---- 下层墙：砖 + 白灰墙裙 ----
    ub(g, 0, 402, 64); texFill(g, q, '#6a2e20', TX.brick);
    ub(g, 0, 402, 64); g.fillStyle = K.lin(g, 0, 160, 0, 680, [lo(0.25), lo(0.02), lo(0.1)]); g.fill();
    // 水痕与白华（竖向，镜像安全）
    if (q.model >= 1) {
      for (i = 0; i < M(q, 0, 10, 18); i++) {
        var wx = rnd() * W, ww = (16 + rnd() * 40) * rSc(wx), wt = rY(wx, 380 - rnd() * 60), wb = rY(wx, 100 + rnd() * 60);
        g.fillStyle = K.lin(g, 0, wt, 0, wb, [lo(0), lo(0.18 + rnd() * 0.12), lo(0.05)]); g.fillRect(wx - ww / 2, wt, ww, wb - wt);
        if (rnd() < 0.5) { g.save(); blobPath(g, wx, wb, ww * 0.9, 10, rnd, 10, 0.6); g.fillStyle = 'rgba(224,218,204,0.14)'; g.fill(); g.restore(); }
      }
    }
    // 墙裙（白灰，剥落露砖）
    ub(g, 0, 112, 64); texFill(g, q, '#c8c2b2', TX.plaster);
    ub(g, 0, 112, 64); g.fillStyle = K.lin(g, 0, 520, 0, 680, [lo(0.25), lo(0.38), lo(0.5)]); g.fill();
    for (i = 0; i < M(q, 3, 8, 14); i++) {
      var ppx = rnd() * W, ppu = 30 + rnd() * 60, ppr = (20 + rnd() * 46) * rSc(ppx);
      peel(g, q, ppx, rY(ppx, ppu), ppr, ppr * 0.42, 5020 + i);
    }
    ub(g, 108, 116, 64); g.fillStyle = '#4a4840'; g.fill();
    ub(g, 116, 117.5, 64); g.fillStyle = hi(0.18); g.fill();
    ub(g, -2, 12, 64); g.fillStyle = '#26221e'; g.fill();
    // 壁柱
    for (i = 0; i < RP.length; i++) rotPilaster(g, q, RP[i]);
    // ---- 五道铁栅门 ----
    var WVs = [];
    for (i = 0; i < RG.length; i++) WVs.push(rotGate(g, q, RG[i], i, lampLit));
    // ---- 二楼回廊：楼板、托架、铁栏杆 ----
    ub(g, 386, 404); texFill(g, q, '#1e2422', TX.iron); g.fillStyle = lo(0.2); g.fill();
    ub(g, 402, 404); g.fillStyle = hi(0.12); g.fill();
    if (q.model >= 1) for (i = 0; i < 120; i++) { var rvx = (i + 0.5) * W / 120; circle(g, rvx, rY(rvx, 395), 2 * rSc(rvx), 'rgba(80,90,88,0.6)'); }
    for (i = 0; i < RP.length; i++) rotBracket(g, q, RP[i]);
    if (q.light >= 1) { cband(g, function (x) { return rY(x, 386); }, function (x) { return rY(x, 386) + 40 * rSc(x); }); g.fillStyle = K.lin(g, 0, 160, 0, 360, [lo(0.4), lo(0.1)]); g.fill(); }
    // 栏杆
    var nbal = M(q, 90, 140, 180);
    for (i = 0; i <= nbal; i++) {
      var blx = i * W / nbal, bsc = rSc(blx), y0 = rY(blx, 468), y1 = rY(blx, 404);
      rect(g, blx - 1.6 * bsc, y0, 3.2 * bsc, y1 - y0, '#16191a');
      if (q.model >= 2 && i % 2 === 0) { g.beginPath(); g.arc(blx, (y0 + y1) / 2, 5 * bsc, 0, TAU); stroke(g, 1.4, '#16191a'); }
    }
    ub(g, 462, 470); g.fillStyle = '#1a1d1e'; g.fill();
    ub(g, 469, 470.5); g.fillStyle = hi(0.2); g.fill();
    ub(g, 412, 416); g.fillStyle = '#16191a'; g.fill();
    // ---- 广播喇叭（左上墙）----
    hornSpeaker(g, q, 300, 104, 1.05);
    // ---- 地面：石板（同心环 + 放射缝）----
    var RD = [0, 12, 28, 50, 80, 118, 166, 226, 300, 390, 500, 640];
    var flY = function (x, d) { return rBase(x) + d * (1 + 0.12 * rC(x)); };
    for (var r = 0; r < RD.length - 1; r++) {
      var da = RD[r], db = RD[r + 1];
      cband(g, function (x) { return flY(x, da); }, function (x) { return flY(x, db); }, 32);
      texFill(g, q, r % 2 ? '#4a4844' : '#46443f', TX.flags, r * 131, r * 47, 1, 0.55 + r * 0.05);
      g.fillStyle = 'rgba(20,18,16,' + (0.12 + (r % 3) * 0.05).toFixed(2) + ')'; g.fill();
      g.strokeStyle = 'rgba(10,8,6,0.7)'; g.lineWidth = 1.2 + r * 0.25; g.stroke();
      if (q.model >= 0) {
        var nj = Math.max(5, 22 - r * 2), off = (r % 2) * 0.5;
        for (var j = 0; j < nj; j++) {
          var jx = W * (j + off) / nj, jy0 = flY(jx, da), jy1 = flY(jx, db);
          seg(g, jx, jy0, jx - rS(jx) * (jy1 - jy0) * 0.9, jy1, 1.2 + r * 0.2, 'rgba(10,8,6,0.6)');
        }
      }
    }
    // 中央磨得发亮、两端更暗
    if (q.light >= 1) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.translate(960, 760); g.scale(1, 0.22);
      g.fillStyle = K.rad(g, 0, 0, 0, 820, [[0, 'rgba(170,180,200,0.16)'], [1, 'rgba(170,180,200,0)']]); g.fillRect(-820, -820, 1640, 1640);
      g.restore();
    }
    cband(g, function (x) { return rBase(x) - 4; }, function (x) { return rBase(x) + 40; }); g.fillStyle = K.lin(g, 0, 590, 0, 700, [lo(0.5), lo(0)]); g.fill();
    // ---- 看守台 ----
    var WP = watchPlatform(g, q, lampLit);
    // ---- 粗柱子与杜鹃钟 ----
    var PX = 1500, PW = 150, PF = 902;
    (function () {
      if (q.light >= 1) K.contact(g, PX, PF, 130, 18, 0.65);
      // 柱身：八角形木柱（竖向的面）
      var fac = [[-0.5, -0.32, -0.42], [-0.32, 0.32, 0.02], [0.32, 0.5, -0.5]];
      for (var f = 0; f < fac.length; f++) {
        var fx0 = PX + fac[f][0] * PW, fx1 = PX + fac[f][1] * PW;
        texRect(g, q, fx0, -2, fx1 - fx0, PF - 40, '#2a1a10', TX.woodD, fx0, 0);
        rect(g, fx0, -2, fx1 - fx0, PF - 40, fac[f][2] > 0 ? hi(fac[f][2]) : lo(-fac[f][2]));
      }
      g.fillStyle = K.lin(g, PX - PW * 0.32, 0, PX + PW * 0.32, 0, [lo(0.1), hi(0.08), lo(0.2)]); g.fillRect(PX - PW * 0.32, -2, PW * 0.64, PF - 40);
      // 铁箍
      var hoops = [60, 640];
      for (var hI = 0; hI < hoops.length; hI++) { var hy = hoops[hI]; rect(g, PX - PW / 2 - 3, hy, PW + 6, 16, '#1a1c1c'); rect(g, PX - PW / 2 - 3, hy, PW + 6, 2, hi(0.15)); if (q.model >= 1) for (var rv = 0; rv < 5; rv++) circle(g, PX - PW * 0.4 + rv * PW * 0.2, hy + 8, 2.4, '#3a3c3c'); }
      // 石柱础
      fillP(g, [PX - PW / 2 - 14, PF - 40, PX + PW / 2 + 14, PF - 40, PX + PW / 2 + 22, PF, PX - PW / 2 - 22, PF], '#6a6660');
      rect(g, PX - PW / 2 - 22, PF - 6, PW + 44, 6, '#4a4844'); rect(g, PX - PW / 2 - 14, PF - 40, PW + 28, 2, hi(0.2));
      // 柱上的告示（贴着的旧纸）
      if (q.model >= 1) { rect(g, PX - 30, 700, 60, 80, 'rgba(210,200,176,0.75)'); for (var tl = 0; tl < 5; tl++) rect(g, PX - 22, 712 + tl * 12, 44 - (tl % 2) * 12, 2, 'rgba(40,30,20,0.4)'); }
    })();
    var CK = cuckooClock(g, q, PX, 236, 1.0, { hh: 11, mm: 56, swing: 6 });
    // ---- 十四把椅子（围成一圈；本半边 6 把 + 两端各半把）----
    var chairY = 990;
    for (i = 0; i < RCH.length; i++) rotChair(g, q, RCH[i], chairY, 0.98);
    // ---- 法要（memorial / dark）----
    var MT = null, WL = [];
    if (memorial) {
      WL.push(workLight(g, q, 411, 870, 1));
      WL.push(workLight(g, q, 1234, 870, -1));
      MT = memorialTable(g, q, 960, 906, dark);
    }
    // ---- 吊灯 ----
    var CH = ringChandelier(g, q, 960, 168, lampLit);

    // ================= 光照 =================
    var Lm;
    if (!memorial) {
      Lm = [
        { lin: [0, 0, 0, H], stops: [[0, 'rgba(20,22,34,0.1)'], [0.5, 'rgba(60,56,60,0.1)'], [1, 'rgba(70,60,56,0.15)']] },
        { x: 960, y: 180, r: 700, ry: 520, c: '#ffcf96', i: 0.55, fall: 0.3 },
        { x: 960, y: 40, r: 900, ry: 420, c: '#a8b8d4', i: 0.45 },
        { x: 960, y: 400, r: 1100, ry: 300, c: '#8a8090', i: 0.25 },
        { x: 960, y: 780, r: 820, ry: 260, c: '#d8c8b0', i: 0.38 },
        { x: 1500, y: 360, r: 260, ry: 300, c: '#e8d0b0', i: 0.25, q: 1 }
      ];
      for (i = 0; i < RG.length; i++) Lm.push({ x: RG[i], y: rY(RG[i], 150), r: 150, ry: 220, c: '#d8b888', i: 0.18, q: 1 });
    } else {
      Lm = [
        { lin: [0, 0, 0, H], stops: [[0, 'rgba(10,12,20,0.05)'], [1, 'rgba(40,36,36,0.1)']] },
        { x: 960, y: 700, r: 700, ry: 420, c: '#f4ecd8', i: 0.55, fall: 0.35 },
        { x: 640, y: 560, r: 420, ry: 360, c: '#f8f0dc', i: 0.35 },
        { x: 1180, y: 560, r: 420, ry: 360, c: '#f8f0dc', i: 0.35 },
        { x: 960, y: 820, r: 160, ry: 120, c: '#ff8a50', i: 0.25, q: 1 }
      ];
    }
    lightMap(g, q, memorial ? '#24242e' : '#4a4654', Lm);
    // 自发光
    if (!memorial) {
      for (i = 0; i < SKY.length; i++) {
        var S = SKY[i];
        K.glow(g, S[0], S[1], 90, '#b8c8e0', 0.18);
        shaft(g, q, [S[0] - S[2] * 0.5, 0, S[0] + S[2] * 0.5, 0, 960 + (S[0] - 960) * 0.25 + 160, 900, 960 + (S[0] - 960) * 0.25 - 160, 900], '#b8c8e4', 0.035, 0, 0, 0, 900);
      }
      for (i = 0; i < WVs.length; i++) for (var b2 = 0; b2 < WVs[i].bulbs.length; b2++) { var bp = WVs[i].bulbs[b2]; K.glow(g, bp[0], bp[1], 16 * rSc(RG[i]), '#ffd890', 0.45); }
      for (i = 0; i < WVs.length; i++) K.glow(g, WVs[i].win[0], WVs[i].win[1], WVs[i].win[2] * 1.6, '#a8b8d0', 0.22);
      chandelierGlow(g, q, CH, 0.7);
      if (WP.lamp) { K.glow(g, WP.lamp[0], WP.lamp[1] + 6, 60, '#ffe0a0', 0.4); }
      if (q.light >= 2) { K.motes(g, K.rng(5091), 40, 560, 160, 800, 640, '#e8eef8', 0.25); }
    } else {
      for (i = 0; i < WL.length; i++) { K.glow(g, WL[i].x, WL[i].y, 40, '#ffffff', 0.8); if (q.light >= 1) K.glow(g, WL[i].x, WL[i].y, 260, '#fff4d8', 0.25); }
      incenseGlow(g, q, MT, 0.7);
    }
    // 两端（近处）的墙更暗，穹顶更暗：压迫感
    g.fillStyle = K.lin(g, 0, 0, W, 0, [[0, lo(0.24)], [0.2, lo(0.04)], [0.5, lo(0)], [0.8, lo(0.04)], [1, lo(0.24)]]); g.fillRect(0, 0, W, H);
    finish(g, q, { vig: 0.5, vOnly: true });
    if (dark) {
      // 停电：几乎全黑，只剩线香三点红光、吊灯与杜鹃钟的模糊轮廓
      g.fillStyle = 'rgba(2,2,6,0.95)'; g.fillRect(0, 0, W, H);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(90,96,120,0.16)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse ? g.ellipse(960, 168, 92, 18, 0, 0, TAU) : g.arc(960, 168, 92, 0, TAU); g.stroke();
      seg(g, 960, 0, 960, 98, 2, 'rgba(90,96,120,0.12)');
      g.beginPath(); g.moveTo(PX, 236); g.lineTo(PX + 101, 310); g.lineTo(PX + 75, 302); g.lineTo(PX + 75, 450); g.lineTo(PX - 75, 450); g.lineTo(PX - 75, 302); g.lineTo(PX - 101, 310); g.closePath(); g.stroke();
      g.beginPath(); g.arc(PX, CK.y, CK.r, 0, TAU); g.stroke();
      g.restore();
      incenseGlow(g, q, MT, 0.9);
      // 线香照亮的一点点：遗照的框与白布
      if (q.light >= 1) K.glow(g, 960, 820, 200, '#ff6a30', 0.08);
    }
  }
  DM.HDBG.def('rotunda', {
    draw: function (g, q, v) { drawRotunda(g, q, v); },
    lights: function (v) {
      if (v === 'dark') return [LT(950, 785, 18, '#ff5a28', 0.5, 0.2, 'candle'), LT(960, 786, 18, '#ff5a28', 0.5, 0.25, 'candle'), LT(970, 785, 18, '#ff5a28', 0.5, 0.2, 'candle')];
      if (v === 'memorial') return [LT(433, 570, 260, '#fff4dc', 0.55, 0.02, 'lamp'), LT(1212, 570, 260, '#fff4dc', 0.55, 0.02, 'lamp'), LT(960, 785, 50, '#ff6a30', 0.45, 0.2, 'candle')];
      return [LT(960, 190, 260, '#ffcf96', 0.6, 0.03, 'lamp'), LT(960, 40, 320, '#b8c8e0', 0.35, 0, 'window'),
        LT(1030, 410, 60, '#ffe0a0', 0.35, 0.02, 'lamp')];
    },
    key: function (v) { return v === 'dark' ? { x: 0, color: '#ff7a40', amb: '#06060c', rim: 0.15 } : v === 'memorial' ? { x: 0, color: '#f4eedc', amb: '#22222c', rim: 0.6 } : { x: 0, color: '#ecdcc4', amb: '#2e3040', rim: 0.55 }; },
    outdoor: false
  });

  /* ================================================================
   * 共用：室内物件
   * ================================================================ */
  // 平面的铁栅拱门（远景用）：拱圈、门洞里的走廊纵深、铁栅、番号
  function flatGate(g, q, cx, by, w, h, num, seed, lit) {
    var ar = w * 0.5, x = cx - w / 2, y = by - h;
    function path(e) { g.beginPath(); g.moveTo(x - e, by); g.lineTo(x - e, y + ar); g.quadraticCurveTo(x - e, y - e, cx, y - e); g.quadraticCurveTo(x + w + e, y - e, x + w + e, y + ar); g.lineTo(x + w + e, by); g.closePath(); }
    path(w * 0.12); texFill(g, q, '#6a2c1c', TX.brickS); g.fillStyle = lo(0.15); g.fill();
    path(0); g.fillStyle = '#1e1a18'; g.fill();
    g.save(); path(0); g.clip();
    var vy = by - h * 0.42, k = 0.16;
    g.fillStyle = K.lin(g, 0, vy, 0, by, ['#2c2a28', '#4a4844']); g.fillRect(x, vy, w, by - vy);
    fillP(g, [x, y, cx - w * k / 2, vy - h * k * 0.5, cx - w * k / 2, vy + h * k * 0.4, x, by], '#2a1814');
    fillP(g, [x + w, y, cx + w * k / 2, vy - h * k * 0.5, cx + w * k / 2, vy + h * k * 0.4, x + w, by], '#24140f');
    rect(g, cx - w * k * 0.3, vy - h * k * 0.3, w * k * 0.6, h * k * 0.35, '#8a96aa');
    var cu = by - h * 0.5;
    seg(g, x, cu, cx - w * k / 2, vy, 3, '#121414'); seg(g, x + w, cu, cx + w * k / 2, vy, 3, '#121414');
    if (q.model >= 1) for (var d = 0; d < 4; d++) { var t = 0.12 + d * 0.2; rect(g, lerp(x, cx - w * k / 2, t) + 2, lerp(by - h * 0.42, vy - h * k * 0.1, t), w * 0.05 * (1 - t), h * 0.3 * (1 - t * 0.8), '#121a16'); rect(g, lerp(x + w, cx + w * k / 2, t) - 2 - w * 0.05 * (1 - t), lerp(by - h * 0.42, vy - h * k * 0.1, t), w * 0.05 * (1 - t), h * 0.3 * (1 - t * 0.8), '#121a16'); }
    if (lit) circle(g, cx, vy - h * 0.2, 3, '#ffe2a0');
    g.fillStyle = K.rad(g, cx, vy, 4, w, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']); g.fillRect(x, y, w, h);
    var nb = Math.max(6, Math.round(w / 15));
    for (var i = 1; i < nb; i++) { var bx = x + w * i / nb; g.fillStyle = cylGrad(g, bx - 2.5, 5, '#2a3230'); g.fillRect(bx - 2.5, y, 5, h); }
    rect(g, x, by - h * 0.12, w, 7, '#26302c'); rect(g, x, by - h * 0.5, w, 7, '#26302c');
    rect(g, x, y + ar * 0.82, w, h * 0.07, '#1e2422');
    if (num) K.text(g, num, cx, y + ar * 0.82 + h * 0.035, h * 0.06, 'rgba(230,226,214,0.9)', { weight: 'bold' });
    g.restore();
    return { x: cx, y: vy - h * 0.2 };
  }
  // 木门（正面）。o: { glass:'storm'|'round'|'frost', label, col, knobLeft, kind }
  function woodDoor(g, q, x, y, w, h, o) {
    o = o || {};
    var fc = o.frame || '#2e1c10';
    g.beginPath(); g.rect(x - 14, y - 16, w + 28, h + 16); texFill(g, q, fc, TX.woodD); bevel(g, x - 14, y - 16, w + 28, h + 16, 4, 0.16, 0.45);
    g.beginPath(); g.rect(x, y, w, h); texFill(g, q, o.col || '#4a2c16', o.t || TX.woodM);
    g.fillStyle = K.lin(g, x, 0, x + w, 0, [hi(0.04), lo(0.24)]); g.fillRect(x, y, w, h);
    if (o.paint) { g.fillStyle = K.rgba(o.paint, 0.72); g.fillRect(x, y, w, h); }
    var Wn = null;
    if (o.glass === 'round') {
      var rcx = x + w / 2, rcy = y + h * 0.26, rr = Math.min(w * 0.26, 34);
      circle(g, rcx, rcy, rr + 8, '#8a7a5a'); circle(g, rcx, rcy, rr + 4, '#3a2a1a');
      g.save(); g.beginPath(); g.arc(rcx, rcy, rr, 0, TAU); g.clip();
      g.fillStyle = K.lin(g, 0, rcy - rr, 0, rcy + rr, [o.lit ? '#d8c8a0' : '#3a3a3a', o.lit ? '#a89870' : '#1e1e1e']); g.fillRect(rcx - rr, rcy - rr, rr * 2, rr * 2);
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(rcx - rr, rcy); g.lineTo(rcx, rcy - rr); g.lineTo(rcx + rr * 0.3, rcy - rr); g.lineTo(rcx - rr, rcy + rr * 0.3); g.fill();
      g.restore();
      Wn = { x: rcx - rr, y: rcy - rr, w: rr * 2, h: rr * 2 };
      groove(g, x + w * 0.14, y + h * 0.5, w * 0.72, h * 0.42, 4, 0.38);
    } else if (o.glass) {
      var px = x + w * 0.14, py = y + h * 0.07, pw = w * 0.72, ph = h * (o.gh || 0.42);
      rect(g, px - 5, py - 5, pw + 10, ph + 10, K.shade(o.col || '#4a2c16', -0.4));
      if (o.glass === 'storm') stormView(g, q, px, py, pw, ph, { kind: o.kind || 'trees', seed: o.seed, horizon: o.horizon || 0.7 });
      else { g.fillStyle = K.lin(g, 0, py, 0, py + ph, ['#b8b4a6', '#8a8678']); g.fillRect(px, py, pw, ph); }
      var gc = o.gcols || 2, gr = o.grows || 2;
      for (var c = 1; c < gc; c++) rect(g, px + pw * c / gc - 3, py, 6, ph, '#3a2414');
      for (var r = 1; r < gr; r++) rect(g, px, py + ph * r / gr - 3, pw, 6, '#3a2414');
      if (o.label) K.text(g, o.label, px + pw / 2, py + ph * 0.5, Math.min(26, pw * 0.2), '#2a2420', { weight: 'bold' });
      Wn = { x: px, y: py, w: pw, h: ph };
      groove(g, x + w * 0.14, y + h * (o.gh || 0.42) + h * 0.12, w * 0.72, h * (0.84 - (o.gh || 0.42)), 4, 0.38);
    } else {
      groove(g, x + w * 0.14, y + h * 0.07, w * 0.72, h * 0.38, 4, 0.38); groove(g, x + w * 0.14, y + h * 0.52, w * 0.72, h * 0.4, 4, 0.38);
    }
    var kx = o.knobLeft ? x + 24 : x + w - 24;
    g.fillStyle = metalGrad(g, kx - 8, 0, kx + 8, 0, '#b8963e'); circle(g, kx, y + h * 0.52, 8, g.fillStyle); rect(g, kx - 4, y + h * 0.52 + 12, 8, 14, '#4a3a1a');
    if (q.light >= 1) K.ao(g, x, y, w, h, 16, 0.3, 'tlr');
    return Wn;
  }
  // 木护墙板（腰板）
  function wainscot(g, q, y0, y1, o) {
    o = o || {};
    texRect(g, q, 0, y0, W, y1 - y0, o.col || '#3a2414', o.t || TX.woodM);
    g.fillStyle = K.lin(g, 0, y0, 0, y1, [hi(0.04), lo(0.3)]); g.fillRect(0, y0, W, y1 - y0);
    if (q.model >= 1) { var pw = o.pw || 190; for (var x = 16; x < W; x += pw) groove(g, x, y0 + 26, pw - 30, y1 - y0 - 58, 4, 0.34); }
    rect(g, 0, y0 - 8, W, 14, o.trim || '#2a180c'); rect(g, 0, y0 - 8, W, 2, hi(0.2));
    rect(g, 0, y1 - 18, W, 18, '#160c06'); rect(g, 0, y1 - 18, W, 1.5, hi(0.1));
  }
  // 灰泥上墙 + 木腰板的房间外壳（管理栋）
  function adminShell(g, q, R, o) {
    o = o || {};
    var top = o.ceil || 64;
    ceilBeams(g, q, top, { beams: o.beams });
    texRect(g, q, 0, top, W, R.base - top, o.wallCol || '#c4b898', o.wallT || TX.plasterC);
    g.fillStyle = K.lin(g, 0, top, 0, R.base, [[0, lo(0.3)], [0.35, lo(0.05)], [1, lo(0.12)]]); g.fillRect(0, top, W, R.base - top);
    weather(g, q, 0, top, W, R.base - top, { seed: o.seed || 3, wet: 0.06, efflor: false });
    if (o.peel !== false) peelWall(g, q, 0, top + 60, W, (o.wain || R.base - 200) - top - 120, M(q, 1, 2, 3), (o.seed || 3) + 40);
    rect(g, 0, top, W, 14, '#3a2818'); rect(g, 0, top + 14, W, 4, lo(0.35));
    if (o.picRail) { rect(g, 0, o.picRail, W, 8, '#3a2818'); rect(g, 0, o.picRail, W, 2, hi(0.18)); }
    var wy = o.wain === undefined ? R.base - 200 : o.wain;
    if (wy) wainscot(g, q, wy, R.base, { col: o.wainCol, t: o.wainT, pw: o.pw });
    if (q.light >= 1) K.ao(g, 0, top, W, 140, 100, 0.35, 't');
    return { top: top, wain: wy };
  }
  // 荧光灯（吸顶，日光灯管）
  function fluoLamp(g, q, x, y, w, lit) {
    rect(g, x - 8, y - 6, w + 16, 14, '#cfcac0'); rect(g, x - 8, y + 6, w + 16, 3, lo(0.3));
    g.fillStyle = K.lin(g, 0, y + 8, 0, y + 22, lit === false ? ['#9a9890', '#6a6860'] : ['#ffffff', '#e4eef2']); K.rr(g, x, y + 8, w, 14, 7); g.fill();
    return { x: x, y: y + 15, w: w, lit: lit !== false };
  }
  function fluoGlow(g, q, F, a) {
    if (!F.lit) return;
    glowRect(g, F.x, F.y - 6, F.w, 12, '#f4fbff', a * 0.6);
    if (q.light >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.translate(F.x + F.w / 2, F.y); g.scale(1, 0.35); g.fillStyle = K.rad(g, 0, 0, 0, F.w * 0.9, [[0, 'rgba(226,240,250,' + a * 0.45 + ')'], [1, 'rgba(226,240,250,0)']]); g.fillRect(-F.w, -F.w, F.w * 2, F.w * 2); g.restore(); }
  }
  // 绿罩台灯
  function bankLamp(g, q, x, by, s) {
    s = s || 1;
    ell(g, x, by, 26 * s, 7 * s, '#6a5428'); ell(g, x, by - 3 * s, 22 * s, 5 * s, '#b8963e');
    seg(g, x, by - 4 * s, x, by - 54 * s, 4 * s, '#a8883a');
    g.beginPath(); g.moveTo(x - 48 * s, by - 50 * s); g.quadraticCurveTo(x, by - 82 * s, x + 48 * s, by - 50 * s); g.lineTo(x + 44 * s, by - 44 * s); g.lineTo(x - 44 * s, by - 44 * s); g.closePath();
    g.fillStyle = K.lin(g, 0, by - 82 * s, 0, by - 44 * s, ['#2a6a3a', '#1a4a28', '#0e2a16']); g.fill();
    rect(g, x - 44 * s, by - 46 * s, 88 * s, 3 * s, '#c8a24a');
    return { x: x, y: by - 44 * s, s: s };
  }
  function bankLampGlow(g, q, L, a) {
    a = a === undefined ? 1 : a;
    glowRect(g, L.x - 40 * L.s, L.y - 2, 80 * L.s, 3, '#fff0c0', 0.6 * a);
    if (q.light < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(L.x, L.y + 46 * L.s); g.scale(1, 0.32);
    g.fillStyle = K.rad(g, 0, 0, 0, 150 * L.s, [[0, 'rgba(255,220,150,' + 0.35 * a + ')'], [1, 'rgba(255,220,150,0)']]); g.fillRect(-150 * L.s, -150 * L.s, 300 * L.s, 300 * L.s); g.restore();
  }
  // 摊开的本子（日志、记录簿）：透视四边形 + 两页横线 + 手写
  function openBook(g, q, pts, o) {
    o = o || {};
    var rnd = K.rng(o.seed || 3);
    var a = [pts[0], pts[1]], b = [pts[2], pts[3]], c = [pts[4], pts[5]], d = [pts[6], pts[7]];
    // 封皮（略大）
    fillP(g, [a[0] - 6, a[1] - 3, b[0] + 6, b[1] - 3, c[0] + 8, c[1] + 4, d[0] - 8, d[1] + 4], o.cover || '#2a1a10');
    fillP(g, pts, o.paper || '#e6dcc2');
    if (q.tex > 0) { K.poly(g, pts); texFill(g, q, '#e6dcc2', TX.paper, 0, 0, 1, 1, 0.6); }
    var mt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], mb = [(d[0] + c[0]) / 2, (d[1] + c[1]) / 2];
    g.fillStyle = K.lin(g, mt[0] - 20, 0, mt[0] + 20, 0, [lo(0), lo(0.25), lo(0)]); K.poly(g, [mt[0] - 18, mt[1], mt[0] + 18, mt[1], mb[0] + 22, mb[1], mb[0] - 22, mb[1]]); g.fill();
    seg(g, mt[0], mt[1], mb[0], mb[1], 1.5, lo(0.35));
    var nl = o.lines || 12;
    for (var i = 1; i < nl; i++) {
      var t = i / nl, l0 = [lerp(a[0], d[0], t), lerp(a[1], d[1], t)], r0 = [lerp(b[0], c[0], t), lerp(b[1], c[1], t)];
      seg(g, l0[0], l0[1], r0[0], r0[1], 0.8, 'rgba(90,110,150,0.35)');
      if (q.model >= 1 && rnd() < (o.fill || 0.75)) {
        for (var side = 0; side < 2; side++) {
          var s0 = side ? 0.54 : 0.05, s1 = side ? 0.95 : 0.46, len = rnd.range(0.3, 1);
          var p0 = [lerp(l0[0], r0[0], s0), lerp(l0[1], r0[1], s0)], p1 = [lerp(l0[0], r0[0], s0 + (s1 - s0) * len), lerp(l0[1], r0[1], s0 + (s1 - s0) * len)];
          g.beginPath(); g.moveTo(p0[0], p0[1] - 2);
          var n = 8; for (var k = 1; k <= n; k++) { var tt = k / n; g.lineTo(lerp(p0[0], p1[0], tt), lerp(p0[1], p1[1], tt) - 2 - (k % 2 ? 2.4 : 0)); }
          stroke(g, 1.1, o.ink || 'rgba(30,40,80,0.7)');
        }
      }
    }
  }
  // 黑色拨号电话
  function phone(g, q, x, by, s) {
    s = s || 1;
    if (q.light >= 1) K.contact(g, x, by, 60 * s, 8 * s, 0.5);
    g.fillStyle = K.lin(g, 0, by - 40 * s, 0, by, ['#3a3a3c', '#0c0c0e']);
    g.beginPath(); g.moveTo(x - 50 * s, by); g.lineTo(x - 38 * s, by - 36 * s); g.lineTo(x + 38 * s, by - 36 * s); g.lineTo(x + 50 * s, by); g.closePath(); g.fill();
    ell(g, x, by - 18 * s, 20 * s, 9 * s, '#e8e4d8'); ell(g, x, by - 18 * s, 7 * s, 3.5 * s, '#1a1a1a');
    if (q.model >= 1) for (var i = 0; i < 10; i++) { var a = i / 10 * TAU; circle(g, x + Math.cos(a) * 13 * s, by - 18 * s + Math.sin(a) * 5.5 * s, 2 * s, '#2a2a2a'); }
    // 听筒
    g.fillStyle = K.lin(g, 0, by - 56 * s, 0, by - 36 * s, ['#4a4a4c', '#101012']);
    K.rr(g, x - 54 * s, by - 52 * s, 108 * s, 14 * s, 7 * s); g.fill();
    ell(g, x - 50 * s, by - 44 * s, 14 * s, 11 * s, '#18181a'); ell(g, x + 50 * s, by - 44 * s, 14 * s, 11 * s, '#18181a');
    rect(g, x - 40 * s, by - 52 * s, 80 * s, 2, hi(0.25));
    g.beginPath(); g.moveTo(x + 50 * s, by - 6 * s); g.bezierCurveTo(x + 80 * s, by, x + 70 * s, by + 14 * s, x + 96 * s, by + 10 * s); stroke(g, 2.5 * s, '#101012');
  }
  // 搪瓷水壶
  function enamelKettle(g, q, x, by, s, col) {
    s = s || 1; col = col || '#e8e4d8';
    if (q.light >= 1) K.contact(g, x, by, 46 * s, 7 * s, 0.5);
    g.fillStyle = K.rad(g, x - 12 * s, by - 34 * s, 3, 46 * s, [K.shade(col, 0.3), col, K.shade(col, -0.45)]);
    g.beginPath(); g.moveTo(x - 34 * s, by); g.quadraticCurveTo(x - 40 * s, by - 40 * s, x - 18 * s, by - 52 * s); g.lineTo(x + 18 * s, by - 52 * s); g.quadraticCurveTo(x + 40 * s, by - 40 * s, x + 34 * s, by); g.closePath(); g.fill();
    ell(g, x, by - 52 * s, 18 * s, 5 * s, K.shade(col, -0.15)); circle(g, x, by - 58 * s, 5 * s, '#1a1a1a');
    g.beginPath(); g.moveTo(x + 30 * s, by - 24 * s); g.quadraticCurveTo(x + 52 * s, by - 32 * s, x + 58 * s, by - 52 * s); g.lineTo(x + 52 * s, by - 54 * s); g.quadraticCurveTo(x + 46 * s, by - 38 * s, x + 28 * s, by - 34 * s); g.closePath(); g.fillStyle = K.shade(col, -0.1); g.fill();
    g.beginPath(); g.moveTo(x - 24 * s, by - 50 * s); g.quadraticCurveTo(x, by - 86 * s, x + 24 * s, by - 50 * s); stroke(g, 3.5 * s, '#2a2a2a');
    ell(g, x, by - 4 * s, 34 * s, 4 * s, 'rgba(30,60,50,0.6)');
    if (q.model >= 1) { g.save(); g.beginPath(); g.arc(x - 18 * s, by - 20 * s, 6 * s, 0, TAU); g.fillStyle = 'rgba(40,30,20,0.6)'; g.fill(); g.restore(); }
  }

  /* ================================================================
   * 看守台 watch_desk（站在台上，隔着值班桌望五条走廊）
   * ================================================================ */
  function drawWatchDesk(g, q) {
    setKey(0.3);
    var i, rnd = K.rng(5501);
    // 远景：中央看守所的墙（穹顶下沿、回廊、五道铁栅门）
    rect(g, 0, 0, W, 470, '#1a1210');
    texRect(g, q, 0, 0, W, 90, '#22140c', TX.boards); rect(g, 0, 0, W, 90, lo(0.5));
    for (i = 0; i < 16; i++) { var rx = i * 128 + 40; g.fillStyle = K.lin(g, rx - 7, 0, rx + 7, 0, ['#0e0804', '#3a2414', '#1a0e06']); g.fillRect(rx - 7, 0, 14, 90); }
    brickWall(g, q, 0, 90, W, 380, { seed: 5502, wet: 0.2 });
    rect(g, 0, 86, W, 12, '#2a1a10');
    // 回廊（窄窄一条）
    rect(g, 0, 118, W, 12, '#1a1d1e'); rect(g, 0, 118, W, 2, hi(0.12));
    for (i = 0; i < 160; i++) rect(g, i * 12, 92, 2, 26, '#16191a');
    rect(g, 0, 90, W, 5, '#1a1d1e');
    if (q.light >= 1) { g.fillStyle = K.lin(g, 0, 130, 0, 190, [lo(0.4), lo(0)]); g.fillRect(0, 130, W, 60); }
    var gl = [];
    for (i = 0; i < 5; i++) {
      var gcx = 190 + i * 385, gh = i === 2 ? 270 : 300, gby = i === 2 ? 432 : 448;
      gl.push(flatGate(g, q, gcx, gby, i === 2 ? 170 : 190, gh, RNUM[i], 5510 + i, true));
      if (q.model >= 1 && i < 4) { var px = gcx + 192; rect(g, px - 20, 150, 40, gby - 150, lo(0.18)); rect(g, px - 20, 150, 4, gby - 150, hi(0.05)); }
    }
    dado(g, q, 0, 404, W, 52, { seed: 5520, kick: false, noPeel: true, col: '#8a8476' });
    // 大厅的地面（从栏杆缝里看到）
    var fy0 = 452;
    g.fillStyle = K.lin(g, 0, fy0, 0, 860, ['#2e2c2a', '#4e4a44']); g.fillRect(0, fy0, W, 860 - fy0);
    if (q.tex > 0) texRect(g, q, 0, fy0, W, 860 - fy0, '#44403a', TX.concrete, 0, fy0, 1, 0.35, 0.35);
    // 大厅的同心圆石环（从台上俯看）
    g.save(); g.beginPath(); g.rect(0, fy0, W, 860 - fy0); g.clip();
    for (var rr = 0; rr < 9; rr++) { var rad = 260 + rr * rr * 26 + rr * 90; earc(g, 960, 1060, rad * 1.9, rad * 0.62); stroke(g, 2, lo(0.45)); earc(g, 960, 1062, rad * 1.9, rad * 0.62); stroke(g, 1, hi(0.06)); }
    for (var sp = -6; sp <= 6; sp++) { var ang = -PI / 2 + sp * 0.2; seg(g, 960 + Math.cos(ang) * 300, 1060 + Math.sin(ang) * 98, 960 + Math.cos(ang) * 2400, 1060 + Math.sin(ang) * 780, 1.2, lo(0.3)); }
    g.restore();
    g.fillStyle = K.lin(g, 0, fy0, 0, fy0 + 80, [lo(0.55), lo(0)]); g.fillRect(0, fy0, W, 80);
    // 远处的椅子（围成一圈）
    if (q.model >= 1) for (i = 0; i < 6; i++) { var chx = 120 + i * 340 + (i > 2 ? 60 : 0), chy = 540; rect(g, chx - 22, chy - 50, 44, 8, '#2a180c'); rect(g, chx - 22, chy - 20, 44, 6, '#3a2212'); rect(g, chx - 20, chy - 50, 4, 70, '#1e1208'); rect(g, chx + 16, chy - 50, 4, 70, '#1e1208'); }
    // ---- 台面的木栏（左右两侧可见）----
    var rT = 470, rB = 842;
    if (q.light >= 1) { g.fillStyle = K.lin(g, 0, rB - 20, 0, rB + 10, [lo(0), lo(0.4)]); g.fillRect(0, rB - 20, W, 30); }
    // 台面的地板（栏杆以内，近处）
    var plat = [0, rB, W, rB, W, H, 0, H];
    K.poly(g, plat); g.fillStyle = K.lin(g, 0, rB, 0, H, ['#2a1a0e', '#4a3018']); g.fill();
    if (q.tex > 0) { K.poly(g, plat); texFill(g, q, '#3a2414', TX.floorH, 0, rB, 1, 0.5, 0.7); }
    for (i = 0; i < 4; i++) rect(g, 0, rB + 16 + i * i * 18, W, 2, lo(0.45));
    function baluster(bx, top, bot, s) {
      g.fillStyle = cylGrad(g, bx - 9 * s, 18 * s, '#3e2412'); g.fillRect(bx - 9 * s, top, 18 * s, bot - top);
      if (q.model >= 1) { ell(g, bx, top + 40 * s, 13 * s, 6 * s, '#2a160a'); ell(g, bx, bot - 40 * s, 13 * s, 6 * s, '#2a160a'); g.fillStyle = cylGrad(g, bx - 13 * s, 26 * s, '#4a2c16'); g.fillRect(bx - 13 * s, (top + bot) / 2 - 30 * s, 26 * s, 60 * s); }
    }
    var bxs = [40, 150, 260, 1660, 1770, 1880];
    for (i = 0; i < bxs.length; i++) baluster(bxs[i], rT + 30, rB - 18, 1.3);
    // 扶手与底横木
    g.beginPath(); g.rect(0, rT, W, 32); texFill(g, q, '#4a2c16', TX.woodMH); g.fillStyle = K.lin(g, 0, rT, 0, rT + 32, [hi(0.25), lo(0.35)]); g.fillRect(0, rT, W, 32);
    rect(g, 0, rT, W, 2.5, hi(0.35));
    g.beginPath(); g.rect(0, rB - 22, W, 22); texFill(g, q, '#3a2210', TX.woodDH); rect(g, 0, rB - 22, W, 2, hi(0.2));
    // ---- 右侧角柱（钩子与警棍，锚点 1440-1560, 320-640）----
    (function () {
      var px = 1520, pw = 54;
      g.fillStyle = cylGrad(g, px - pw / 2, pw, '#3a2210'); g.fillRect(px - pw / 2, 150, pw, rB - 150);
      if (q.tex > 0) texRect(g, q, px - pw / 2, 150, pw, rB - 150, '#3a2210', TX.woodD, 0, 0, 1, 1, 0.45);
      rect(g, px - pw / 2 - 6, 140, pw + 12, 20, '#2a180a'); rect(g, px - pw / 2 - 6, 140, pw + 12, 2, hi(0.25));
      ell(g, px, 136, 22, 9, '#4a2c16'); circle(g, px, 120, 16, '#3a2210'); circle(g, px - 5, 115, 5, hi(0.2));
      // 铁钩（铆在柱上的铁板）
      rect(g, px - 14, 324, 28, 36, '#2a2c2c'); rect(g, px - 14, 324, 28, 2, hi(0.3)); circle(g, px - 6, 332, 2.6, '#7a7c7a'); circle(g, px + 6, 352, 2.6, '#7a7c7a');
      g.beginPath(); g.moveTo(px + 4, 350); g.lineTo(px + 30, 362); g.quadraticCurveTo(px + 44, 368, px + 40, 346); stroke(g, 6, '#3a3c3c');
      g.beginPath(); g.moveTo(px + 4, 349); g.lineTo(px + 30, 360); stroke(g, 1.6, hi(0.35));
      // 警棍：皮绳挂在钩上
      g.beginPath(); g.moveTo(px + 30, 362); g.quadraticCurveTo(px + 8, 386, px + 20, 408); g.moveTo(px + 30, 362); g.quadraticCurveTo(px + 48, 388, px + 32, 408); stroke(g, 4, '#6a3a1a');
      g.save(); g.translate(px + 26, 404); g.rotate(-0.06);
      if (q.light >= 1) { g.fillStyle = lo(0.4); K.rr(g, 8, 8, 30, 232, 12); g.fill(); }
      g.fillStyle = cylGrad(g, -15, 30, '#3a2a1e'); K.rr(g, -15, 0, 30, 236, 12); g.fill();
      g.fillStyle = cylGrad(g, -16, 32, '#6a4022'); g.fillRect(-16, 0, 32, 52);
      for (var w2 = 0; w2 < 9; w2++) rect(g, -16, 4 + w2 * 5.5, 32, 1.6, lo(0.4));
      g.fillStyle = metalGrad(g, -16, 0, 16, 0, '#b8963e'); g.fillRect(-16, 54, 32, 7);
      ell(g, 0, 234, 14, 5, '#4a3a2c');
      seg(g, -7, 66, -7, 226, 2.5, hi(0.3));
      g.restore();
    })();
    // ---- 值班桌（桌面透视）----
    var dt0 = 556, dt1 = 742, dx0 = 430, dx1 = 1380, nx0 = 340, nx1 = 1450;
    if (q.light >= 1) K.contact(g, 960, 1000, 700, 60, 0.5);
    // 桌下（阴影里的横撑与抹布，锚点 800-1000, 800-880）
    rect(g, nx0 + 10, dt1 + 26, nx1 - nx0 - 20, H - dt1, '#120a06');
    g.fillStyle = K.lin(g, 0, dt1, 0, H, [lo(0.2), 'rgba(40,26,14,0.5)']); g.fillRect(nx0 + 10, dt1 + 26, nx1 - nx0 - 20, H - dt1);
    for (var lg = 0; lg < 2; lg++) { var lx = lg ? nx1 - 46 : nx0; g.beginPath(); g.rect(lx, dt1 + 20, 46, H - dt1); texFill(g, q, '#2a180a', TX.woodD); g.fillStyle = K.lin(g, lx, 0, lx + 46, 0, [hi(0.08), lo(0.4)]); g.fillRect(lx, dt1 + 20, 46, H - dt1); }
    var shY = 858;
    fillP(g, [nx0 + 46, shY, nx1 - 46, shY, nx1 - 70, shY - 22, nx0 + 70, shY - 22], '#3a2412');
    rect(g, nx0 + 46, shY, nx1 - nx0 - 92, 16, '#24140a'); rect(g, nx0 + 46, shY, nx1 - nx0 - 92, 1.6, hi(0.2));
    // 抹布（皱成一团，搭在横板上垂下来）
    (function () {
      var cx = 900, cy = shY - 14;
      g.fillStyle = K.lin(g, 0, cy - 30, 0, cy + 40, ['#a8a290', '#6a665a']);
      g.beginPath(); g.moveTo(cx - 80, cy); g.quadraticCurveTo(cx - 70, cy - 34, cx - 20, cy - 30); g.quadraticCurveTo(cx + 20, cy - 44, cx + 60, cy - 22); g.quadraticCurveTo(cx + 90, cy - 8, cx + 74, cy + 6);
      g.lineTo(cx + 40, cy + 6); g.quadraticCurveTo(cx + 46, cy + 34, cx + 30, cy + 46); g.lineTo(cx + 6, cy + 42); g.quadraticCurveTo(cx + 10, cy + 20, cx - 6, cy + 8); g.closePath(); g.fill();
      if (q.model >= 1) { g.strokeStyle = 'rgba(60,56,48,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 60, cy - 6); g.quadraticCurveTo(cx - 20, cy - 20, cx + 30, cy - 12); g.moveTo(cx - 30, cy - 24); g.quadraticCurveTo(cx, cy - 10, cx + 50, cy - 26); g.moveTo(cx + 18, cy + 10); g.lineTo(cx + 22, cy + 40); g.stroke(); }
      // 淡淡的血迹
      g.save(); blobPath(g, cx + 24, cy - 16, 12, 6, K.rng(5530), 10, 0.6); g.fillStyle = 'rgba(110,40,30,0.35)'; g.fill(); g.restore();
    })();
    // 桌面
    var top = [dx0, dt0, dx1, dt0, nx1, dt1, nx0, dt1];
    K.poly(g, top); texFill(g, q, '#4a2c16', TX.woodMH, 0, 0, 1.6, 0.7);
    K.poly(g, top); g.fillStyle = K.lin(g, 0, dt0, 0, dt1, [lo(0.2), hi(0.05)]); g.fill();
    // 桌面上的漆面反光
    if (q.light >= 1) { g.save(); K.poly(g, top); g.clip(); g.globalCompositeOperation = 'lighter'; g.fillStyle = K.rad(g, 1240, 600, 10, 360, ['rgba(255,220,160,0.14)', 'rgba(255,220,160,0)']); g.fillRect(dx0, dt0, nx1 - dx0, dt1 - dt0); g.restore(); }
    g.beginPath(); g.rect(nx0, dt1, nx1 - nx0, 26); texFill(g, q, '#3a2210', TX.woodDH); rect(g, nx0, dt1, nx1 - nx0, 2.5, hi(0.35)); rect(g, nx0, dt1 + 24, nx1 - nx0, 2, lo(0.5));
    // 桌上的东西：值班日志（锚点 720-1040, 560-680）
    openBook(g, q, [736, 572, 1020, 572, 1040, 670, 716, 670], { seed: 5540, lines: 13, cover: '#1e2a3a' });
    // 圆珠笔（锚点 1048-1168, 584-608）
    (function () {
      g.save(); g.translate(1108, 596); g.rotate(-0.12);
      if (q.light >= 1) { g.fillStyle = lo(0.35); K.rr(g, -56, 3, 112, 8, 4); g.fill(); }
      g.fillStyle = K.lin(g, 0, -5, 0, 5, ['#4a6aaa', '#1a3a7a', '#0e1e4a']); K.rr(g, -56, -5, 102, 10, 4); g.fill();
      fillP(g, [46, -4, 58, -1, 58, 1, 46, 4], '#c8c4b8'); rect(g, -50, -6, 26, 3, '#c8c4b8');
      rect(g, -56, -2, 102, 1.5, hi(0.3));
      g.restore();
    })();
    // 手电筒（锚点 480-640, 600-656）
    (function () {
      var x0 = 488, y = 628;
      if (q.light >= 1) K.contact(g, 560, y + 18, 80, 8, 0.5);
      g.fillStyle = K.lin(g, 0, y - 13, 0, y + 13, ['#3a3c40', '#8a8e94', '#2a2c30', '#141618']); K.rr(g, x0, y - 13, 112, 26, 6); g.fill();
      g.fillStyle = K.lin(g, 0, y - 20, 0, y + 20, ['#4a4c50', '#b8bcc2', '#3a3c40', '#18191b']); g.beginPath(); g.moveTo(x0 + 110, y - 13); g.lineTo(x0 + 130, y - 20); g.lineTo(x0 + 146, y - 20); g.lineTo(x0 + 146, y + 20); g.lineTo(x0 + 130, y + 20); g.lineTo(x0 + 110, y + 13); g.closePath(); g.fill();
      ell(g, x0 + 146, y, 5, 20, '#d8dce0'); ell(g, x0 + 147, y, 3, 15, '#f4f4e8');
      if (q.model >= 1) for (var k = 0; k < 7; k++) rect(g, x0 + 12 + k * 8, y - 13, 3, 26, lo(0.3));
      rect(g, x0 + 80, y - 17, 14, 6, '#c02a20');
    })();
    // 台灯（右后）、钥匙串、茶杯
    var BL = bankLamp(g, q, 1250, 604, 1.5);
    if (q.model >= 1) {
      ell(g, 1180, 700, 22, 7, 'rgba(0,0,0,0.3)'); g.fillStyle = cylGrad(g, 1162, 36, '#d8d0bc'); g.fillRect(1162, 662, 36, 36); ell(g, 1180, 662, 18, 5, '#5a3a18'); ell(g, 1180, 698, 18, 5, '#b8ae98');
      for (var kk = 0; kk < 4; kk++) { g.save(); g.translate(600 + kk * 9, 700); g.rotate(-0.6 + kk * 0.35); rect(g, -2, 0, 4, 26, '#b8963e'); circle(g, 0, 0, 5, '#a8863a'); g.restore(); }
      g.beginPath(); g.arc(612, 694, 12, 0, TAU); stroke(g, 2.5, '#8a8a84');
    }

    // ================= 光照 =================
    lightMap(g, q, '#3c3a48', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(30,34,50,0.15)'], [0.5, 'rgba(40,38,44,0.1)'], [1, 'rgba(40,30,24,0.15)']] },
      { x: 1250, y: 640, r: 620, ry: 340, c: '#ffcf96', i: 0.65, fall: 0.3 },
      { x: 1540, y: 470, r: 160, ry: 260, c: '#ffd8a8', i: 0.35 },
      { x: 880, y: 640, r: 520, ry: 220, c: '#ffcf96', i: 0.3 },
      { x: 960, y: 120, r: 1100, ry: 360, c: '#9aaccc', i: 0.35 },
      { x: 960, y: 300, r: 900, ry: 200, c: '#7a7684', i: 0.2 }
    ]);
    bankLampGlow(g, q, BL);
    for (i = 0; i < gl.length; i++) K.glow(g, gl[i].x, gl[i].y, 40, '#ffd890', 0.35);
    if (q.light >= 2) K.motes(g, K.rng(5591), 26, 900, 200, 800, 500, '#ffe8c8', 0.22);
    finish(g, q, { vig: 0.5 });
  }
  DM.HDBG.def('watch_desk', {
    draw: function (g, q) { drawWatchDesk(g, q); },
    lights: [LT(1250, 545, 220, '#ffcf96', 0.55, 0.02, 'lamp'), LT(960, 60, 400, '#b8c8e0', 0.25, 0, 'window')],
    key: { x: 0.4, color: '#ffd6a8', amb: '#2c2c3c', rim: 0.5 },
    outdoor: false
  });

  /* ================================================================
   * 前台 front_desk（旧看守事务室）
   * ================================================================ */
  function drawFrontDesk(g, q) {
    setKey(-0.3);
    var i, R = Room(960, 430, 700, 1400), rnd = K.rng(5601);
    var SH = adminShell(g, q, R, { ceil: 64, wain: 520, seed: 5602, picRail: 140, pw: 200 });
    plankFloor(g, q, R, { pw: 72, seed: 5603 });
    floorAO(g, q, R, 0.45);
    // 左：玄关门（双开玻璃门，门外是雨）
    var EN = woodDoor(g, q, 40, 250, 130, 450, { glass: 'storm', gh: 0.46, kind: 'trees', seed: 5604, gcols: 2, grows: 3, knobLeft: false });
    // 门前的脚垫
    fillP(g, [10, 760, 210, 760, 226, 812, -6, 812], '#3a2a1e');
    if (q.tex > 0) { K.poly(g, [10, 760, 210, 760, 226, 812, -6, 812]); texFill(g, q, '#3a2a1e', TX.khaki, 0, 0, 1, 1, 0.6); }
    // 门边的伞架与湿伞
    if (q.model >= 1) { g.fillStyle = cylGrad(g, 196, 40, '#5a5a56'); g.fillRect(196, 640, 40, 66); seg(g, 210, 640, 200, 560, 3, '#1a1a2a'); fillP(g, [200, 560, 186, 610, 214, 610], '#22283a'); seg(g, 224, 640, 238, 574, 3, '#3a2a1a'); }
    // 右：通往中央看守所的走廊口（拱形开口，纵深）
    (function () {
      var x = 1690, y = 250, w = 210, h = 450, vx = 1795, vy = 470, k = 0.22;
      g.beginPath(); g.moveTo(x - 16, R.base); g.lineTo(x - 16, y + 50); g.quadraticCurveTo(x - 16, y - 16, x + w / 2, y - 16); g.quadraticCurveTo(x + w + 16, y - 16, x + w + 16, y + 50); g.lineTo(x + w + 16, R.base); g.closePath();
      texFill(g, q, '#3a2414', TX.woodD); g.fillStyle = lo(0.2); g.fill();
      g.save(); g.beginPath(); g.moveTo(x, R.base); g.lineTo(x, y + 50); g.quadraticCurveTo(x, y, x + w / 2, y); g.quadraticCurveTo(x + w, y, x + w, y + 50); g.lineTo(x + w, R.base); g.closePath(); g.clip();
      g.fillStyle = K.lin(g, 0, y, 0, R.base, ['#1a1614', '#2a2420']); g.fillRect(x, y, w, h);
      function P(px, py, kk) { return [vx + (px - vx) * kk, vy + (py - vy) * kk]; }
      var a = P(x, y, k), b = P(x + w, R.base, k);
      fillP(g, [x, y, a[0], a[1], a[0], b[1], x, R.base], '#3a3226'); fillP(g, [x + w, y, b[0], a[1], b[0], b[1], x + w, R.base], '#2a2420');
      fillP(g, [x, R.base, x + w, R.base, b[0], b[1], a[0], b[1]], '#4a3a28');
      rect(g, a[0], a[1], b[0] - a[0], b[1] - a[1], '#4a3428');
      // 尽头：中央看守所的铁栅门
      for (var bI = 0; bI < 6; bI++) rect(g, a[0] + (b[0] - a[0]) * (bI + 0.5) / 6 - 1, a[1], 2.5, b[1] - a[1], '#141616');
      g.fillStyle = K.rad(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2, 60, ['rgba(255,210,140,0.35)', 'rgba(255,210,140,0)']); g.fillRect(a[0] - 40, a[1] - 40, b[0] - a[0] + 80, b[1] - a[1] + 80);
      for (var s = 1; s < 4; s++) { var kk = 1 - s * (1 - k) / 4, p0 = P(x, R.base, kk), p1 = P(x + w, R.base, kk); seg(g, p0[0], p0[1], p1[0], p1[1], 1, lo(0.4)); }
      g.fillStyle = K.lin(g, x, 0, x + w, 0, [lo(0.3), lo(0), lo(0.4)]); g.fillRect(x, y, w, h);
      g.restore();
    })();
    // 钥匙板（锚点 560-1120, 160-480）
    var KB = { x: 572, y: 168, w: 540, h: 300 };
    (function () {
      var x = KB.x, y = KB.y, w = KB.w, h = KB.h;
      wallShadow(g, q, x, y, w, h, 0.45);
      g.beginPath(); g.rect(x - 14, y - 14, w + 28, h + 28); texFill(g, q, '#2a180a', TX.woodD); bevel(g, x - 14, y - 14, w + 28, h + 28, 5, 0.2, 0.45);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#4a2c16', TX.woodMH); g.fillStyle = lo(0.15); g.fillRect(x, y, w, h);
      // 上方的牌子
      rect(g, x + w / 2 - 70, y + 8, 140, 26, '#e8e0c8'); K.text(g, '舍房鍵', x + w / 2, y + 22, 16, '#2a1a0a', { weight: 'bold' });
      var rows = 5, cols = 12, missing = { '0,3': 1, '1,7': 1, '2,1': 1, '2,9': 1, '3,5': 1, '4,10': 1 };
      for (var r = 0; r < rows; r++) {
        rect(g, x + 10, y + 52 + r * 50 + 34, w - 20, 2, lo(0.25));
        for (var c = 0; c < cols; c++) {
          var hx = x + 28 + c * (w - 56) / (cols - 1), hy = y + 52 + r * 50;
          circle(g, hx, hy, 3.4, '#b8963e'); rect(g, hx - 1, hy, 2, 6, '#8a6a2a');
          if (q.model >= 1) { rect(g, hx - 9, hy + 26, 18, 9, '#e8e0c8'); rect(g, hx - 6, hy + 29, 12, 1.5, 'rgba(40,30,20,0.5)'); }
          if (missing[r + ',' + c]) continue;
          // 铜钥匙 + 木牌
          g.save(); g.translate(hx, hy + 4); g.rotate((rnd() - 0.5) * 0.2);
          circle(g, 0, 3, 4.5, '#c8a050'); circle(g, 0, 3, 2, '#4a2c16');
          g.fillStyle = metalGrad(g, -2, 0, 2, 0, '#c8a050'); g.fillRect(-1.5, 6, 3, 14);
          rect(g, 0, 15, 4, 2, '#c8a050'); rect(g, 0, 18, 3, 2, '#c8a050');
          g.restore();
        }
      }
      if (q.light >= 1) K.ao(g, x, y, w, h, 16, 0.35);
    })();
    // 杜鹃的规则（打印的告示，贴在钥匙板旁）
    (function () {
      var x = 1140, y = 380, w = 50, h = 72;
      wallShadow(g, q, x, y, w, h, 0.25);
      rect(g, x, y, w, h, '#f0ece0'); rect(g, x + 6, y + 8, w - 12, 4, '#2a2a2a');
      for (var l = 0; l < 9; l++) rect(g, x + 6, y + 18 + l * 5.5, w - 12 - (l % 3) * 6, 1.5, 'rgba(30,30,30,0.55)');
      circle(g, x + w / 2, y + 3, 2.5, '#c02020');
    })();
    // 组织图（锚点 1200-1440, 160-360）
    (function () {
      var x = 1212, y = 170, w = 220, h = 180;
      wallShadow(g, q, x, y, w, h, 0.35);
      rect(g, x - 8, y - 8, w + 16, h + 16, '#2a1a0e');
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#d8ccac', TX.paper); g.fillStyle = 'rgba(120,90,40,0.15)'; g.fillRect(x, y, w, h);
      K.text(g, '不歸谷監獄 組織圖', x + w / 2, y + 16, 13, '#2a1a0a', { weight: 'bold' });
      var bx = [[x + w / 2 - 30, y + 32]], lv2 = [x + 20, x + 86, x + 152], lv3 = [];
      rect(g, bx[0][0], bx[0][1], 60, 18, 'rgba(255,255,255,0.4)'); g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.2; g.strokeRect(bx[0][0], bx[0][1], 60, 18);
      seg(g, x + w / 2, y + 50, x + w / 2, y + 66, 1.2, '#3a2a1a'); seg(g, lv2[0] + 24, y + 66, lv2[2] + 24, y + 66, 1.2, '#3a2a1a');
      for (var k = 0; k < 3; k++) { seg(g, lv2[k] + 24, y + 66, lv2[k] + 24, y + 76, 1.2, '#3a2a1a'); g.strokeRect(lv2[k], y + 76, 48, 16); for (var m = 0; m < 2; m++) { lv3.push([lv2[k] + m * 26, y + 116]); seg(g, lv2[k] + 24, y + 92, lv2[k] + 11 + m * 26, y + 116, 1, '#3a2a1a'); g.strokeRect(lv2[k] + m * 26, y + 116, 22, 40); } }
      if (q.light >= 1) { g.fillStyle = K.lin(g, x, y, x + w, y + h, ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0)']); g.fillRect(x, y, w, h); }
    })();
    // 挂钟（锚点 1520-1656, 120-256）
    wallClock(g, q, 1588, 190, 56, 6, 48, { sec: 12 });
    // ---- 柜台（锚点 320-1520, 560-760）----
    var CT = 552, CB = 772, cx0 = 300, cx1 = 1540;
    if (q.light >= 1) K.contact(g, 920, CB, 680, 24, 0.6);
    fillP(g, [cx0 - 10, CT, cx1 + 10, CT, cx1 - 30, CT - 30, cx0 + 30, CT - 30], '#5a3a1e');
    K.poly(g, [cx0 - 10, CT, cx1 + 10, CT, cx1 - 30, CT - 30, cx0 + 30, CT - 30]); texFill(g, q, '#5a3a1e', TX.woodMH, 0, 0, 1, 0.6, 0.7);
    if (q.light >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; K.poly(g, [cx0 - 10, CT, cx1 + 10, CT, cx1 - 30, CT - 30, cx0 + 30, CT - 30]); g.fillStyle = K.lin(g, cx0, 0, cx1, 0, ['rgba(255,220,170,0)', 'rgba(255,220,170,0.14)', 'rgba(255,220,170,0)']); g.fill(); g.restore(); }
    g.beginPath(); g.rect(cx0 - 10, CT, cx1 - cx0 + 20, 18); texFill(g, q, '#3a2210', TX.woodDH); rect(g, cx0 - 10, CT, cx1 - cx0 + 20, 2.5, hi(0.35));
    g.beginPath(); g.rect(cx0, CT + 18, cx1 - cx0, CB - CT - 18); texFill(g, q, '#3a2210', TX.woodD);
    g.fillStyle = K.lin(g, 0, CT, 0, CB, [hi(0.03), lo(0.3)]); g.fillRect(cx0, CT + 18, cx1 - cx0, CB - CT - 18);
    if (q.model >= 1) for (var p = 0; p < 6; p++) { var px = cx0 + 16 + p * (cx1 - cx0 - 32) / 6; groove(g, px + 6, CT + 40, (cx1 - cx0 - 32) / 6 - 12, CB - CT - 76, 5, 0.38); }
    rect(g, cx0, CB - 16, cx1 - cx0, 16, '#160c06');
    // 柜台上的东西：花瓶（锚点 400-504, 480-576）
    (function () {
      var x = 452, by = CT - 10;
      if (q.light >= 1) K.contact(g, x, by, 34, 6, 0.5);
      g.fillStyle = K.lin(g, x - 22, 0, x + 22, 0, ['#2a3a5a', '#6a88b8', '#3a4a7a', '#1a2440']);
      g.beginPath(); g.moveTo(x - 10, by - 72); g.quadraticCurveTo(x - 28, by - 40, x - 18, by); g.lineTo(x + 18, by); g.quadraticCurveTo(x + 28, by - 40, x + 10, by - 72); g.closePath(); g.fill();
      ell(g, x, by - 72, 10, 3, '#1a2440');
      var fl = [[-24, -118, '#e8e0f0'], [8, -128, '#f0d0d8'], [26, -104, '#e8e0f0'], [-6, -100, '#d8c060']];
      for (var f = 0; f < fl.length; f++) { seg(g, x, by - 70, x + fl[f][0], by + fl[f][1] + 8, 2, '#3a5a2a'); for (var pe = 0; pe < 5; pe++) { var a = pe / 5 * TAU; ell(g, x + fl[f][0] + Math.cos(a) * 6, by + fl[f][1] + Math.sin(a) * 6, 5, 5, fl[f][2]); } circle(g, x + fl[f][0], by + fl[f][1], 3, '#c8a030'); }
      ell(g, x - 30, by - 84, 14, 5, '#3a6a2a'); ell(g, x + 28, by - 80, 14, 5, '#2e5a24');
    })();
    // 电话（锚点 1200-1360, 520-600）
    phone(g, q, 1278, CT - 12, 1.2);
    // 登记簿、呼叫铃
    openBook(g, q, [760, CT - 26, 940, CT - 26, 950, CT - 6, 750, CT - 6], { seed: 5610, lines: 6, cover: '#3a1a10' });
    if (q.model >= 1) { ell(g, 1050, CT - 10, 18, 5, '#3a3a3a'); g.fillStyle = metalGrad(g, 1034, 0, 1066, 0, '#c8c4b8'); g.beginPath(); g.arc(1050, CT - 12, 16, PI, TAU); g.fill(); circle(g, 1050, CT - 30, 4, '#a8a49a'); }
    // 吊灯
    var B1 = bulbLamp(g, q, 470, 330, { s: 1.15, top: 60 }), B2 = bulbLamp(g, q, 1160, 400, { s: 1.15, top: 60 });

    lightMap(g, q, '#4a4250', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,30,30,0.1)'], [1, 'rgba(40,30,24,0.12)']] },
      { x: 470, y: 450, r: 620, ry: 520, c: '#ffcf96', i: 0.55, fall: 0.3 },
      { x: 1160, y: 520, r: 600, ry: 500, c: '#ffcf96', i: 0.5, fall: 0.3 },
      { x: 104, y: 400, r: 220, ry: 360, c: '#9aaccc', i: 0.35 },
      { x: 1795, y: 470, r: 140, ry: 200, c: '#ffcc88', i: 0.25, q: 1 },
      { x: 960, y: 960, r: 900, ry: 220, c: '#a89080', i: 0.25 }
    ]);
    windowGlow(g, q, EN, 0.14);
    bulbGlow(g, q, B1, 0.6); bulbGlow(g, q, B2, 0.6);
    if (q.light >= 2) K.motes(g, K.rng(5691), 20, 600, 300, 900, 400, '#ffe8c8', 0.2);
    finish(g, q, { vig: 0.48 });
    void SH;
  }
  DM.HDBG.def('front_desk', {
    draw: function (g, q) { drawFrontDesk(g, q); },
    lights: [LT(470, 340, 200, '#ffcf96', 0.55, 0.03, 'lamp'), LT(1160, 410, 200, '#ffcf96', 0.55, 0.03, 'lamp'), LT(105, 390, 160, '#a8b8d8', 0.3, 0, 'window')],
    key: { x: 0, color: '#ffd6a8', amb: '#342e3c', rim: 0.45 },
    outdoor: false
  });

  /* ================================================================
   * 食堂 dining（旧职员食堂）
   * ================================================================ */
  function drawDining(g, q) {
    setKey(0);
    var i, R = Room(960, 440, 700, 1400), rnd = K.rng(5701);
    adminShell(g, q, R, { ceil: 60, wain: 540, seed: 5702, wallCol: '#b8b4a0', wallT: TX.plaster, pw: 180 });
    plankFloor(g, q, R, { pw: 80, seed: 5703, far: '#2a1a10', near: '#4e3420' });
    floorAO(g, q, R, 0.45);
    // 高窗（三扇拱窗，窗外是中庭与刑场的内墙）
    var WN = [];
    for (i = 0; i < 3; i++) WN.push(archWindow(g, q, 742 + i * 266, 134, 220, 326, { seed: 5710 + i, kind: 'yard', cols: 2, rows: 4, horizon: 0.66, arch: 90 }));
    // 标语（锚点 160-640, 160-256）
    (function () {
      var x = 170, y = 166, w = 460, h = 84;
      wallShadow(g, q, x, y, w, h, 0.3);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#e4dcc4', TX.paper); g.fillStyle = 'rgba(140,100,40,0.18)'; g.fillRect(x, y, w, h);
      rect(g, x, y, w, 6, '#3a2414'); rect(g, x, y + h - 6, w, 6, '#3a2414');
      K.text(g, '三 餐 定 時', x + w / 2, y + h / 2 + 2, 46, '#1a1410', { weight: 'bold', font: '"WenQuanYi Zen Hei","Noto Serif CJK SC",serif' });
      if (q.model >= 1) { g.fillStyle = 'rgba(120,80,30,0.25)'; g.beginPath(); g.arc(x + w - 40, y + h - 20, 18, 0, TAU); g.fill(); }
    })();
    // 收音机所在的矮柜（锚点 160-360, 440-560）
    var SB = { x: 150, y: 562, w: 240, h: 168 };
    box(g, q, R, SB.x, SB.y, SB.w, SB.h, 0.92, { col: '#3a2412', t: TX.woodM });
    groove(g, SB.x + 14, SB.y + 22, SB.w / 2 - 20, SB.h - 40, 4, 0.4); groove(g, SB.x + SB.w / 2 + 6, SB.y + 22, SB.w / 2 - 20, SB.h - 40, 4, 0.4);
    if (q.light >= 1) K.contact(g, SB.x + SB.w / 2, SB.y + SB.h, SB.w * 0.6, 10, 0.5);
    (function () {
      var x = 172, y = 452, w = 180, h = 106;
      if (q.light >= 1) softRect(g, x + 4, y + 8, w, h, 8, 0.4);
      g.fillStyle = K.lin(g, 0, y, 0, y + h, ['#6a3a1a', '#3a1e0c']); K.rr(g, x, y, w, h, 14); g.fill();
      if (q.tex > 0) { K.rr(g, x, y, w, h, 14); texFill(g, q, '#4a2a12', TX.woodMH, 0, 0, 1, 1, 0.5); }
      // 喇叭布
      g.beginPath(); g.rect(x + 12, y + 14, 92, 76); texFill(g, q, '#a89a78', TX.khaki); 
      if (q.model >= 1) for (var gl = 0; gl < 7; gl++) rect(g, x + 12, y + 20 + gl * 11, 92, 2, 'rgba(60,40,20,0.5)');
      // 调谐刻度窗
      rect(g, x + 112, y + 16, 58, 34, '#e8d8a8'); for (var t = 0; t < 8; t++) rect(g, x + 116 + t * 7, y + 22, 1, 10, '#3a2a1a'); rect(g, x + 140, y + 18, 2, 30, '#c02020');
      circle(g, x + 126, y + 74, 12, '#2a1a0e'); circle(g, x + 158, y + 74, 12, '#2a1a0e'); circle(g, x + 124, y + 71, 3, hi(0.3)); circle(g, x + 156, y + 71, 3, hi(0.3));
      rect(g, x + 8, y, w - 16, 3, hi(0.25));
    })();
    // 厨房门（锚点 1680-1880, 240-840）——带小圆窗
    var KD = woodDoor(g, q, 1694, 260, 172, 440, { glass: 'round', lit: true, col: '#4a3020', paint: '#5a5a48' });
    // 墙上的挂钟与旧菜单板
    wallClock(g, q, 1530, 240, 40, 7, 20);
    // 吊灯 ×2（长桌上方）
    var B1 = bulbLamp(g, q, 640, 360, { s: 1.2, top: 60 }), B2 = bulbLamp(g, q, 1200, 360, { s: 1.2, top: 60 });
    // ---- 长桌与长椅（锚点 320-1520, 600-840）----
    var T0 = 604, T1 = 650, tx0 = 340, tx1 = 1500, nX0 = 300, nX1 = 1540;
    // 远侧的长椅
    rect(g, 380, 610, 1080, 16, '#2a180c'); rect(g, 380, 626, 1080, 60, lo(0.3));
    if (q.light >= 1) K.contact(g, 920, 842, 680, 30, 0.6);
    // 桌腿
    var legs = [nX0 + 20, nX1 - 50, 900];
    for (i = 0; i < legs.length; i++) { g.fillStyle = cylGrad(g, legs[i], 30, '#2a180a'); g.fillRect(legs[i], T1 + 26, 30, 840 - T1 - 26); }
    rect(g, nX0 + 40, 790, nX1 - nX0 - 80, 10, '#1e1008');
    // 桌面
    var top = [tx0, T0, tx1, T0, nX1, T1, nX0, T1];
    K.poly(g, top); texFill(g, q, '#5a3a1e', TX.woodMH, 0, 0, 1.4, 0.5);
    K.poly(g, top); g.fillStyle = K.lin(g, 0, T0, 0, T1, [lo(0.15), hi(0.06)]); g.fill();
    if (q.light >= 1) { g.save(); K.poly(g, top); g.clip(); g.globalCompositeOperation = 'lighter'; g.fillStyle = K.rad(g, 640, 630, 10, 260, ['rgba(255,220,160,0.18)', 'rgba(255,220,160,0)']); g.fillRect(tx0, T0, 600, 60); g.fillStyle = K.rad(g, 1200, 630, 10, 260, ['rgba(255,220,160,0.18)', 'rgba(255,220,160,0)']); g.fillRect(900, T0, 640, 60); g.restore(); }
    g.beginPath(); g.rect(nX0, T1, nX1 - nX0, 28); texFill(g, q, '#3a2210', TX.woodDH); rect(g, nX0, T1, nX1 - nX0, 2.5, hi(0.3)); rect(g, nX0, T1 + 26, nX1 - nX0, 2, lo(0.5));
    // 桌上：搪瓷水壶（锚点 800-920, 560-640）、搪瓷杯、托盘、调料
    enamelKettle(g, q, 858, 630, 1.15, '#e6e2d2');
    var cups = [[520, 640], [600, 626], [1040, 632], [1130, 640], [1290, 628], [420, 628]];
    for (i = 0; i < cups.length; i++) {
      var cx = cups[i][0], cy = cups[i][1];
      ell(g, cx, cy, 15, 4, 'rgba(0,0,0,0.25)');
      g.fillStyle = cylGrad(g, cx - 12, 24, '#e8e4d8'); g.fillRect(cx - 12, cy - 26, 24, 26);
      ell(g, cx, cy - 26, 12, 4, '#2a3a5a'); ell(g, cx, cy - 26, 9, 2.6, '#7a5a30'); rect(g, cx - 12, cy - 26, 24, 3, '#2a3a5a');
      g.beginPath(); g.arc(cx + 14, cy - 14, 7, -PI / 2, PI / 2); stroke(g, 3, '#d8d4c8');
    }
    if (q.model >= 1) { rect(g, 980, 610, 30, 18, '#c83a20'); rect(g, 1016, 608, 20, 20, '#e8e0c8'); ell(g, 1026, 608, 10, 3, '#8a6a3a'); }
    // 近侧的长椅
    (function () {
      var y = 822, x0 = 380, x1 = 1460;
      fillP(g, [x0, y, x1, y, x1 + 16, y + 20, x0 - 16, y + 20], '#5a3a1e');
      if (q.tex > 0) { K.poly(g, [x0, y, x1, y, x1 + 16, y + 20, x0 - 16, y + 20]); texFill(g, q, '#5a3a1e', TX.woodMH, 0, 0, 1, 1, 0.6); }
      g.beginPath(); g.rect(x0 - 16, y + 20, x1 - x0 + 32, 20); texFill(g, q, '#3a2210', TX.woodDH); rect(g, x0 - 16, y + 20, x1 - x0 + 32, 2, hi(0.3));
      for (var l = 0; l < 4; l++) { var lx = lerp(x0, x1 - 26, l / 3); g.fillStyle = cylGrad(g, lx, 26, '#2a180a'); g.fillRect(lx, y + 40, 26, 72); }
      if (q.light >= 1) K.contact(g, (x0 + x1) / 2, y + 112, (x1 - x0) * 0.55, 12, 0.55);
    })();

    lightMap(g, q, '#4a4452', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,40,50,0.12)'], [1, 'rgba(40,30,24,0.12)']] },
      { x: 1008, y: 300, r: 640, ry: 360, c: '#a8bcd8', i: 0.4 },
      { x: 640, y: 480, r: 560, ry: 460, c: '#ffcf96', i: 0.55, fall: 0.3 },
      { x: 1200, y: 480, r: 560, ry: 460, c: '#ffcf96', i: 0.55, fall: 0.3 },
      { x: 960, y: 900, r: 900, ry: 220, c: '#a89080', i: 0.25 },
      { x: 1780, y: 360, r: 140, ry: 160, c: '#ffcc88', i: 0.2, q: 1 }
    ]);
    for (i = 0; i < WN.length; i++) windowGlow(g, q, WN[i], 0.14);
    shaft(g, q, [742, 300, 1500, 300, 1640, 840, 640, 840], '#b8c8e4', 0.05, 0, 300, 0, 840);
    bulbGlow(g, q, B1, 0.6); bulbGlow(g, q, B2, 0.6);
    if (KD && q.light >= 1) K.glow(g, KD.x + KD.w / 2, KD.y + KD.h / 2, 60, '#ffcc88', 0.2);
    if (q.light >= 2) K.motes(g, K.rng(5791), 24, 700, 250, 800, 450, '#e8eef8', 0.22);
    finish(g, q, { vig: 0.48 });
    void rnd;
  }
  DM.HDBG.def('dining', {
    draw: function (g, q) { drawDining(g, q); },
    lights: [LT(640, 370, 220, '#ffcf96', 0.55, 0.03, 'lamp'), LT(1200, 370, 220, '#ffcf96', 0.55, 0.03, 'lamp'), LT(1008, 290, 380, '#a8b8d8', 0.3, 0, 'window')],
    key: { x: 0, color: '#ffe0b8', amb: '#363446', rim: 0.5 },
    outdoor: false
  });

  /* ================================================================
   * 厨房 kitchen
   * ================================================================ */
  function drawKitchen(g, q) {
    setKey(0.3);
    var i, R = Room(960, 430, 720, 1400), rnd = K.rng(5801);
    ceilBeams(g, q, 56);
    // 墙：上半灰泥（烟熏），下半白瓷砖
    texRect(g, q, 0, 56, W, R.base - 56, '#a8a08a', TX.plaster);
    g.fillStyle = K.lin(g, 0, 56, 0, R.base, [[0, 'rgba(30,20,10,0.4)'], [0.4, lo(0.05)], [1, lo(0.1)]]); g.fillRect(0, 56, W, R.base - 56);
    peelWall(g, q, 600, 120, 900, 120, M(q, 1, 2, 4), 5802);
    var tY = 470;
    (function () {
      rect(g, 0, tY, W, R.base - tY, '#5a5850');
      var ts = 36;
      for (var y = tY; y < R.base; y += ts) for (var x = 0; x < W; x += ts) {
        var v = rnd.range(-1, 1), c = K.mix('#d8d6cc', '#b8b4a8', 0.4 + v * 0.3);
        rect(g, x + 1.5, y + 1.5, ts - 3, ts - 3, c);
        if (q.model >= 1) rect(g, x + 2, y + 2, ts - 6, 3, hi(0.18));
      }
      g.fillStyle = K.lin(g, 0, tY, 0, R.base, [lo(0.05), lo(0.25)]); g.fillRect(0, tY, W, R.base - tY);
      rect(g, 0, tY - 6, W, 8, '#4a4a44'); rect(g, 0, tY - 6, W, 2, hi(0.2));
      // 油渍、水渍
      if (q.model >= 1) for (var s = 0; s < 6; s++) { g.save(); blobPath(g, rnd.range(80, 1500), rnd.range(tY + 40, R.base - 20), rnd.range(30, 80), rnd.range(16, 30), rnd, 12, 0.5); g.fillStyle = 'rgba(90,70,30,0.12)'; g.fill(); g.restore(); }
    })();
    concreteFloor(g, q, R, { seed: 5803, far: '#3a3a36', near: '#5e5e58', joint: 260 });
    floorAO(g, q, R, 0.45);
    // 地上的排水沟
    fillP(g, [560, 880, 1360, 880, 1380, 900, 540, 900], '#1a1a18');
    if (q.model >= 1) for (i = 0; i < 40; i++) rect(g, 546 + i * 21, 882, 8, 16, '#3a3a36');
    // ---- 大灶台（锚点 80-520, 400-800）----
    (function () {
      var x = 80, y = 560, w = 440, h = 230, k = 0.86;
      // 烟罩与烟囱
      fillP(g, [60, 320, 540, 320, 480, 230, 120, 230], '#3a3a38');
      g.beginPath(); g.rect(230, 56, 140, 176); texFill(g, q, '#3a3a38', TX.concrete); g.fillStyle = K.lin(g, 230, 0, 370, 0, [lo(0.4), hi(0.05), lo(0.45)]); g.fillRect(230, 56, 140, 176);
      fillP(g, [60, 320, 540, 320, 540, 340, 60, 340], '#2a2a28');
      g.fillStyle = K.lin(g, 0, 230, 0, 330, ['#2a2826', '#4a4642']); K.poly(g, [60, 320, 540, 320, 480, 230, 120, 230]); g.fill();
      // 灶台本体（砖 + 灰泥抹面）
      var b = box(g, q, R, x, y, w, h, k, { col: '#7a3a28', t: TX.brickS, topCol: '#5a5650', tt: TX.concW });
      rect(g, x, y, w, 22, '#5a5650'); rect(g, x, y, w, 2, hi(0.25));
      // 两个火口：烧火口发着余烬的光
      for (var f = 0; f < 2; f++) {
        var fx = x + 70 + f * 220, fy = y + 120;
        g.beginPath(); g.moveTo(fx, fy + 70); g.lineTo(fx, fy + 20); g.quadraticCurveTo(fx + 50, fy - 10, fx + 100, fy + 20); g.lineTo(fx + 100, fy + 70); g.closePath(); g.fillStyle = '#0e0806'; g.fill();
        g.fillStyle = K.rad(g, fx + 50, fy + 66, 2, 50, ['rgba(255,140,60,0.9)', 'rgba(200,60,20,0.5)', 'rgba(60,10,0,0)']); g.fillRect(fx, fy, 100, 70);
        rect(g, fx - 6, fy + 70, 112, 8, '#2a2a28');
      }
      // 大锅（铁锅 + 木盖）
      var pcx = 210, pcy = y - 6;
      ell(g, pcx, pcy, 112, 26, '#1a1a1a');
      g.fillStyle = K.lin(g, 0, pcy - 50, 0, pcy, ['#7a5a36', '#4a3018']); K.ellipse(g, pcx, pcy - 22, 104, 24); g.fill();
      if (q.tex > 0) { K.ellipse(g, pcx, pcy - 22, 104, 24); texFill(g, q, '#5a3a1e', TX.woodMH, 0, 0, 1, 1, 0.6); }
      rect(g, pcx - 104, pcy - 22, 208, 20, '#3a2412');
      g.fillStyle = cylGrad(g, pcx - 30, 60, '#4a2c16'); g.fillRect(pcx - 30, pcy - 58, 60, 14); ell(g, pcx, pcy - 58, 30, 6, '#6a4422');
      // 第二口：铝锅
      var acx = 410, acy = y - 6;
      g.fillStyle = cylGrad(g, acx - 60, 120, '#a8acb0'); g.fillRect(acx - 60, acy - 70, 120, 70); ell(g, acx, acy, 60, 12, '#6a6e72'); ell(g, acx, acy - 70, 60, 12, '#c8ccd0'); ell(g, acx, acy - 70, 52, 9, '#4a4e52');
      rect(g, acx - 76, acy - 58, 16, 6, '#2a2a2a'); rect(g, acx + 60, acy - 58, 16, 6, '#2a2a2a');
      if (q.light >= 1) K.contact(g, x + w / 2, y + h, w * 0.6, 14, 0.6);
      void b;
    })();
    // ---- 刀架（锚点 640-880, 280-400）----
    (function () {
      var x = 650, y = 300, w = 220, h = 30;
      wallShadow(g, q, x, y, w, h + 60, 0.3);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#4a2c16', TX.woodMH); bevel(g, x, y, w, h, 3, 0.2, 0.45);
      var knives = [[690, 'cleaver'], [730, 'long'], [764, 'long'], [796, 'empty'], [826, 'small'], [852, 'small']];
      for (var k2 = 0; k2 < knives.length; k2++) {
        var kx = knives[k2][0], kt = knives[k2][1];
        if (kt === 'empty') { rect(g, kx - 2, y + 8, 4, 18, '#140a04'); continue; }
        var bl = kt === 'cleaver' ? 64 : kt === 'long' ? 84 : 56, bw = kt === 'cleaver' ? 36 : kt === 'long' ? 14 : 10;
        rect(g, kx - 5, y - 30, 10, 34, '#2a1a10'); rect(g, kx - 5, y - 30, 3, 34, hi(0.15));
        g.fillStyle = metalGrad(g, kx - bw / 2, 0, kx + bw / 2, 0, '#b8bcc2');
        g.beginPath(); g.moveTo(kx - bw / 2, y + h); g.lineTo(kx + bw / 2, y + h); g.lineTo(kx + bw / 2, y + h + bl - (kt === 'cleaver' ? 0 : bw)); g.lineTo(kx - bw / 2 + (kt === 'cleaver' ? 0 : bw * 0.3), y + h + bl); g.lineTo(kx - bw / 2, y + h + bl - 4); g.closePath(); g.fill();
        seg(g, kx - bw / 2 + 1, y + h + 4, kx - bw / 2 + 1, y + h + bl - 6, 1, hi(0.5));
      }
    })();
    // ---- 不锈钢水槽（锚点 600-960, 520-720）----
    (function () {
      var x = 600, y = 548, w = 360, h = 186, k = 0.9;
      box(g, q, R, x, y, w, h, k, { col: '#8a9098', t: TX.steelV, topCol: '#b8bec6', tt: TX.steel, frontLo: 0.35 });
      // 水池
      var bp = boxGeo(R, x + 24, y, w - 48, 1, 0.94);
      fillP(g, [x + 24, y - 2, x + w - 24, y - 2, bp.tr[0], bp.tr[1] + 2, bp.tl[0], bp.tl[1] + 2], '#3a3e44');
      fillP(g, [x + 30, y - 4, x + w - 30, y - 4, x + w - 30, y - 10, x + 30, y - 10], 'rgba(200,210,220,0.3)');
      // 水龙头
      var tx = x + w / 2;
      g.fillStyle = cylGrad(g, tx - 6, 12, '#c8ccd2'); g.fillRect(tx - 6, y - 76, 12, 60);
      g.beginPath(); g.moveTo(tx - 6, y - 76); g.quadraticCurveTo(tx - 6, y - 96, tx + 22, y - 96); g.lineTo(tx + 40, y - 96); g.lineTo(tx + 40, y - 84); g.lineTo(tx + 22, y - 84); g.quadraticCurveTo(tx + 6, y - 84, tx + 6, y - 76); g.closePath(); g.fillStyle = '#b8bcc2'; g.fill();
      rect(g, tx - 16, y - 70, 32, 8, '#a8acb2');
      // 门板与把手
      rect(g, x + w / 2 - 1, y + 30, 2, h - 40, lo(0.4));
      rect(g, x + w / 2 - 30, y + 60, 20, 5, '#d8dce0'); rect(g, x + w / 2 + 10, y + 60, 20, 5, '#d8dce0');
      if (q.light >= 1) K.contact(g, x + w / 2, y + h, w * 0.6, 12, 0.5);
      // 架上的碗盘
      for (var p = 0; p < 4; p++) ell(g, x + 60 + p * 20, y - 24 - p * 2, 24, 8, p % 2 ? '#e8e4dc' : '#d8d4ca');
    })();
    // ---- 调料架（锚点 1040-1360, 240-440）----
    (function () {
      var x = 1050, y = 250, w = 300;
      for (var sh = 0; sh < 2; sh++) {
        var sy = y + 80 + sh * 100;
        wallShadow(g, q, x, sy, w, 12, 0.4);
        g.beginPath(); g.rect(x, sy, w, 14); texFill(g, q, '#4a2c16', TX.woodMH); rect(g, x, sy, w, 2, hi(0.25));
        rect(g, x + 20, sy + 14, 8, 18, '#2a180a'); rect(g, x + w - 28, sy + 14, 8, 18, '#2a180a');
        var jars = sh ? [['#c8a040', 30, 50], ['#e8e0d0', 26, 40], ['#6a2a1a', 22, 62], ['#2a4a2a', 24, 56], ['#d8d0c0', 34, 36], ['#8a5a2a', 26, 46], ['#c03a20', 20, 52]] : [['#d8d0c0', 30, 44], ['#3a2a1a', 22, 70], ['#e8e4d8', 28, 52], ['#a07030', 26, 40], ['#4a5a3a', 22, 60], ['#e0d8c8', 30, 46], ['#7a2a1a', 24, 58], ['#c8b890', 22, 42]];
        var jx = x + 14;
        for (var j = 0; j < jars.length && jx < x + w - 20; j++) {
          var J = jars[j];
          g.fillStyle = cylGrad(g, jx, J[1], J[0]); g.fillRect(jx, sy - J[2], J[1], J[2]);
          rect(g, jx + 2, sy - J[2] - 8, J[1] - 4, 8, '#2a2a2a');
          if (q.model >= 1 && j % 2 === 0) rect(g, jx + 3, sy - J[2] * 0.6, J[1] - 6, J[2] * 0.3, 'rgba(240,236,220,0.8)');
          jx += J[1] + 6;
        }
      }
    })();
    // ---- 面粉袋（锚点 1040-1240, 680-880）----
    (function () {
      function sack(cx, by, w, h, open, rot) {
        g.save(); g.translate(cx, by); g.rotate(rot || 0);
        if (q.light >= 1) K.contact(g, 0, 0, w * 0.6, 10, 0.55);
        g.beginPath(); g.moveTo(-w / 2, 0); g.quadraticCurveTo(-w * 0.58, -h * 0.5, -w * 0.42, -h); g.lineTo(w * 0.42, -h); g.quadraticCurveTo(w * 0.58, -h * 0.5, w / 2, 0); g.closePath();
        texFill(g, q, '#dcd4c0', TX.linen); g.fillStyle = K.lin(g, -w / 2, 0, w / 2, 0, [lo(0.25), hi(0.05), lo(0.35)]); g.fill();
        if (open) { ell(g, 0, -h, w * 0.42, 10, '#f4f2ea'); ell(g, 0, -h + 2, w * 0.34, 6, '#ffffff'); }
        else { g.beginPath(); g.moveTo(-w * 0.42, -h); g.quadraticCurveTo(0, -h - 18, w * 0.42, -h); stroke(g, 3, '#b8ae96'); }
        rect(g, -w * 0.3, -h * 0.55, w * 0.6, h * 0.22, 'rgba(160,40,30,0.55)');
        if (q.model >= 1) K.text(g, '小麦粉', 0, -h * 0.44, w * 0.13, 'rgba(250,240,230,0.9)', { weight: 'bold' });
        g.restore();
      }
      sack(1100, 870, 120, 140, false, -0.04);
      sack(1196, 874, 110, 120, true, 0.05);
      // 散落的面粉与量杯
      if (q.light >= 0) { g.save(); blobPath(g, 1180, 884, 90, 12, K.rng(5810), 14, 0.6); g.fillStyle = 'rgba(240,238,228,0.55)'; g.fill(); g.restore(); }
      g.fillStyle = cylGrad(g, 1226, 30, '#c8ccd0'); g.fillRect(1226, 856, 30, 28); ell(g, 1241, 856, 15, 4, '#f4f2ea');
    })();
    // ---- 后门（锚点 1520-1760, 200-840；门上的窗望见柴堆）----
    var BD = woodDoor(g, q, 1530, 236, 220, 484, { glass: 'storm', gh: 0.4, kind: 'trees', seed: 5820, gcols: 2, grows: 2, paint: '#4a5040', horizon: 0.5 });
    if (BD) {
      // 窗外的柴堆（近处，挡住下半部）
      g.save(); g.beginPath(); g.rect(BD.x, BD.y, BD.w, BD.h); g.clip();
      for (var lg = 0; lg < 14; lg++) { var lx = BD.x + (lg % 7) * BD.w / 6.5, ly = BD.y + BD.h - 30 - Math.floor(lg / 7) * 26; circle(g, lx, ly, 14, '#4a3a2a'); circle(g, lx, ly, 9, '#7a6448'); }
      g.restore();
    }
    // ---- 门边的柴堆（锚点 1784-1904, 480-800）----
    (function () {
      var x0 = 1784, x1 = 1910, base = 800;
      if (q.light >= 1) K.contact(g, (x0 + x1) / 2, base, 80, 12, 0.6);
      for (var r = 0; r < 9; r++) {
        for (var c = 0; c < 4; c++) {
          var lx = x0 + 16 + c * 30 + (r % 2) * 14, ly = base - 16 - r * 34;
          if (lx > x1) continue;
          g.save(); g.translate(lx, ly);
          g.beginPath(); g.moveTo(-15, 0); g.lineTo(0, -16); g.lineTo(15, -2); g.lineTo(10, 15); g.lineTo(-11, 14); g.closePath();
          g.fillStyle = K.rad(g, 0, 0, 2, 18, ['#b89868', '#8a6a42', '#4a3420']); g.fill();
          if (q.model >= 1) { g.beginPath(); g.arc(0, 0, 6, 0, TAU); stroke(g, 1, 'rgba(70,50,30,0.6)'); }
          stroke(g, 2, '#2a1e12');
          g.restore();
        }
      }
    })();
    // 荧光灯
    var F1 = fluoLamp(g, q, 560, 64, 300), F2 = fluoLamp(g, q, 1100, 64, 300);

    lightMap(g, q, '#464450', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,40,50,0.12)'], [1, 'rgba(40,36,30,0.12)']] },
      { x: 710, y: 300, r: 700, ry: 600, c: '#eef4f8', i: 0.5, fall: 0.3 },
      { x: 1250, y: 300, r: 700, ry: 600, c: '#eef4f8', i: 0.45, fall: 0.3 },
      { x: 300, y: 700, r: 260, ry: 160, c: '#ff8a40', i: 0.35, q: 1 },
      { x: 1640, y: 380, r: 260, ry: 300, c: '#9aaccc', i: 0.3 }
    ]);
    fluoGlow(g, q, F1, 0.6); fluoGlow(g, q, F2, 0.6);
    windowGlow(g, q, BD, 0.12);
    if (q.light >= 1) { K.glow(g, 200, 720, 120, '#ff7a30', 0.3); K.glow(g, 420, 720, 120, '#ff7a30', 0.3); }
    finish(g, q, { vig: 0.45 });
  }
  DM.HDBG.def('kitchen', {
    draw: function (g, q) { drawKitchen(g, q); },
    lights: [LT(710, 90, 260, '#eef4ff', 0.45, 0.04, 'lamp'), LT(1250, 90, 260, '#eef4ff', 0.45, 0.04, 'lamp'), LT(200, 720, 120, '#ff7a30', 0.5, 0.4, 'fire'), LT(420, 720, 120, '#ff7a30', 0.45, 0.4, 'fire')],
    key: { x: 0.2, color: '#eef0f4', amb: '#363844', rim: 0.45 },
    outdoor: false
  });

  /* ================================================================
   * 共用：框、瓶、椅
   * ================================================================ */
  function frame(g, q, x, y, w, h, o) {
    o = o || {};
    var b = o.b || 12;
    wallShadow(g, q, x - b, y - b, w + b * 2, h + b * 2, o.sh === undefined ? 0.4 : o.sh);
    g.beginPath(); g.rect(x - b, y - b, w + b * 2, h + b * 2); texFill(g, q, o.col || '#3a2210', TX.woodDH);
    if (o.gold) { g.fillStyle = metalGrad(g, x - b, y - b, x + w + b, y + h + b, '#8a6a2a'); g.globalAlpha = 0.6; g.fillRect(x - b, y - b, w + b * 2, h + b * 2); g.globalAlpha = 1; }
    bevel(g, x - b, y - b, w + b * 2, h + b * 2, Math.max(2, b * 0.35), 0.25, 0.5);
    rect(g, x - 2, y - 2, w + 4, h + 4, lo(0.5));
  }
  function bottle(g, q, x, by, w, h, col, o) {
    o = o || {};
    var nk = w * 0.32, sh = h * 0.42;
    g.fillStyle = K.lin(g, x - w / 2, 0, x + w / 2, 0, [K.shade(col, -0.5), K.shade(col, 0.25), col, K.shade(col, -0.6)]);
    g.beginPath(); g.moveTo(x - w / 2, by); g.lineTo(x - w / 2, by - h + sh); g.quadraticCurveTo(x - w / 2, by - h + sh * 0.55, x - nk / 2, by - h + sh * 0.3); g.lineTo(x - nk / 2, by - h); g.lineTo(x + nk / 2, by - h); g.lineTo(x + nk / 2, by - h + sh * 0.3); g.quadraticCurveTo(x + w / 2, by - h + sh * 0.55, x + w / 2, by - h + sh); g.lineTo(x + w / 2, by); g.closePath(); g.fill();
    if (o.label !== false) rect(g, x - w * 0.4, by - h * 0.45, w * 0.8, h * 0.24, o.labelCol || '#e8dcb8');
    if (o.fill !== undefined) { rect(g, x - w / 2 + 2, by - h * o.fill, w - 4, 2, 'rgba(255,200,120,0.35)'); }
    rect(g, x - nk / 2 - 1, by - h - 4, nk + 2, 6, o.cap || '#2a1a10');
    seg(g, x - w * 0.28, by - h + sh + 4, x - w * 0.28, by - 6, Math.max(1, w * 0.08), 'rgba(255,255,255,0.35)');
  }
  // 皮面高背椅（正面，椅背在桌后露出）
  function highChair(g, q, cx, top, w, h, col) {
    col = col || '#4a1a12';
    if (q.light >= 1) softRect(g, cx - w / 2 + 10, top + 14, w, h, 30, 0.35);
    g.beginPath(); g.moveTo(cx - w / 2, top + h); g.lineTo(cx - w / 2, top + 40); g.quadraticCurveTo(cx - w / 2, top, cx, top - 6); g.quadraticCurveTo(cx + w / 2, top, cx + w / 2, top + 40); g.lineTo(cx + w / 2, top + h); g.closePath();
    texFill(g, q, col, TX.leather); g.fillStyle = K.rad(g, cx - w * 0.15, top + h * 0.3, 10, w * 0.8, ['rgba(255,220,200,0.12)', lo(0.1), lo(0.45)]); g.fill();
    // 拉扣（钉扣皮面）
    if (q.model >= 1) for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) { var bx = cx - w * 0.33 + c * w * 0.22 + (r % 2) * w * 0.11, by = top + 50 + r * 48; if (bx > cx + w * 0.4) continue; circle(g, bx, by, 3.5, lo(0.5)); circle(g, bx - 1, by - 1, 1.4, hi(0.25)); }
    // 铜钉边
    if (q.model >= 1) for (var s = 0; s < 18; s++) { var t = s / 17; circle(g, cx - w / 2 + 6, top + 44 + t * (h - 50), 2.2, '#b8963e'); circle(g, cx + w / 2 - 6, top + 44 + t * (h - 50), 2.2, '#b8963e'); }
  }

  /* ================================================================
   * 所长室 director_room
   * ================================================================ */
  function drawDirector(g, q) {
    setKey(-0.2);
    var i, R = Room(960, 440, 720, 1400), rnd = K.rng(5901);
    adminShell(g, q, R, { ceil: 60, wain: 470, seed: 5902, wallCol: '#5a6656', wallT: TX.plasterG, picRail: 96, pw: 160, wainCol: '#2e1a0c', wainT: TX.woodD });
    // 地毯 + 木地板
    plankFloor(g, q, R, { pw: 64, seed: 5903 });
    (function () {
      var a = R.fp(380, 1.02), b = R.fp(1540, 1.02), c = R.fp(1540, R.dB), d = R.fp(380, R.dB);
      var pts = [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]];
      K.poly(g, pts); g.fillStyle = '#4a1a16'; g.fill();
      if (q.tex > 0) { K.poly(g, pts); texFill(g, q, '#4a1a16', TX.khaki, 0, 0, 1, 1, 0.35); }
      var a2 = R.fp(440, 1.06), b2 = R.fp(1480, 1.06), c2 = R.fp(1480, R.dB), d2 = R.fp(440, R.dB);
      K.poly(g, [a2[0], a2[1], b2[0], b2[1], c2[0], c2[1], d2[0], d2[1]]); stroke(g, 6, '#8a6a2a');
      K.poly(g, pts); g.fillStyle = K.lin(g, 0, a[1], 0, H, [lo(0.3), lo(0)]); g.fill();
    })();
    floorAO(g, q, R, 0.45);
    // 窗（锚点 600-1320, 120-360）：横长的三连窗，外面下着雨
    var WX = 610, WY = 128, WW = 700, WH = 226;
    g.beginPath(); g.rect(WX - 20, WY - 20, WW + 40, WH + 40); texFill(g, q, '#2e1a0c', TX.woodDH); bevel(g, WX - 20, WY - 20, WW + 40, WH + 40, 5, 0.18, 0.45);
    stormView(g, q, WX, WY, WW, WH, { kind: 'wing', seed: 5904, horizon: 0.72 });
    for (i = 1; i < 3; i++) rect(g, WX + WW * i / 3 - 6, WY, 12, WH, '#2e1a0c');
    rect(g, WX, WY + WH * 0.36 - 4, WW, 8, '#2e1a0c');
    var WN = { x: WX, y: WY, w: WW, h: WH };
    // 窗帘（暗红天鹅绒，束起）
    function curtain(x0, x1, left) {
      g.beginPath(); g.moveTo(x0, 70); g.lineTo(x1, 70);
      if (left) { g.quadraticCurveTo(x1 - 10, 260, x0 + (x1 - x0) * 0.45, 300); g.quadraticCurveTo(x0 + (x1 - x0) * 0.4, 420, x0 + (x1 - x0) * 0.8, 460); g.lineTo(x0, 460); }
      else { g.lineTo(x1, 460); g.lineTo(x0 + (x1 - x0) * 0.2, 460); g.quadraticCurveTo(x0 + (x1 - x0) * 0.6, 420, x0 + (x1 - x0) * 0.55, 300); g.quadraticCurveTo(x0 + 10, 260, x0, 70); }
      g.closePath(); g.fillStyle = K.lin(g, x0, 0, x1, 0, ['#3a0c0c', '#6a1a18', '#2a0808', '#5a1414', '#2a0808']); g.fill();
      if (q.model >= 1) for (var f = 0; f < 5; f++) { var fx = x0 + (x1 - x0) * (f + 0.5) / 5; seg(g, fx, 72, fx + (left ? -1 : 1) * 4, 280, 2, lo(0.3)); }
      rect(g, left ? x0 + (x1 - x0) * 0.35 : x0 + (x1 - x0) * 0.4, 296, (x1 - x0) * 0.3, 10, '#b8963e');
    }
    curtain(540, 650, true); curtain(1270, 1380, false);
    rect(g, 520, 64, 880, 10, '#5a4220'); circle(g, 520, 69, 9, '#8a6a2a'); circle(g, 1400, 69, 9, '#8a6a2a');
    // 历代所长肖像（锚点 80-560, 120-360）
    for (i = 0; i < 4; i++) {
      var fx = 100 + i * 118, fy = 140, fw = 86, fh = 112;
      if (i >= 2) { fx = 100 + (i - 2) * 118 + 236; }
      frame(g, q, fx, fy + (i % 2) * 0, fw, fh, { b: 10, gold: true, sh: 0.35 });
      var px = fx, py = fy;
      g.fillStyle = K.lin(g, 0, py, 0, py + fh, ['#8a8270', '#5a5446']); g.fillRect(px, py, fw, fh);
      // 半身像（剪影 + 制帽）
      var cx = px + fw / 2;
      g.fillStyle = '#2a2620'; g.beginPath(); g.moveTo(px + 6, py + fh); g.quadraticCurveTo(px + 10, py + fh * 0.66, cx, py + fh * 0.64); g.quadraticCurveTo(px + fw - 10, py + fh * 0.66, px + fw - 6, py + fh); g.closePath(); g.fill();
      ell(g, cx, py + fh * 0.44, fw * 0.16, fh * 0.15, '#6a6252'); ell(g, cx, py + fh * 0.42, fw * 0.14, fh * 0.1, '#7a7260');
      if (i < 3) { fillP(g, [cx - fw * 0.2, py + fh * 0.33, cx + fw * 0.2, py + fh * 0.33, cx + fw * 0.15, py + fh * 0.22, cx - fw * 0.15, py + fh * 0.22], '#1e1c18'); rect(g, cx - fw * 0.22, py + fh * 0.32, fw * 0.44, 4, '#1a1814'); }
      if (q.model >= 1) { rect(g, cx - 6, py + fh * 0.74, 12, 3, '#c8b070'); rect(g, cx - 2, py + fh * 0.7, 4, 16, '#c8c0a8'); }
      g.fillStyle = K.lin(g, px, py, px + fw, py + fh, ['rgba(255,250,230,0.18)', 'rgba(255,250,230,0)']); g.fillRect(px, py, fw, fh);
      rect(g, cx - 18, fy + fh + 14, 36, 8, '#b8963e');
    }
    // 第四幅空着（只有钉子和褪色的框痕）
    // 宣传海报「执行体验」（锚点 1440-1720, 160-520）
    (function () {
      var x = 1452, y = 170, w = 256, h = 340;
      wallShadow(g, q, x, y, w, h, 0.4);
      rect(g, x - 6, y - 6, w + 12, h + 12, '#1a1a1a');
      g.fillStyle = K.lin(g, 0, y, 0, y + h, ['#1a1214', '#3a1416']); g.fillRect(x, y, w, h);
      if (q.tex > 0) texRect(g, q, x, y, w, h, '#2a1416', TX.paper, 0, 0, 1, 1, 0.12);
      K.text(g, '不歸谷監獄', x + w / 2, y + 30, 20, '#e8dcc0', { weight: 'bold' });
      K.text(g, '執行体験', x + w / 2, y + 74, 46, '#e83a2a', { weight: 'bold' });
      rect(g, x + 24, y + 104, w - 48, 2, '#c8a050');
      // 插画：三个按钮的面板
      var px = x + 28, py = y + 128, pw = w - 56, ph = 116;
      rect(g, px, py, pw, ph, '#c8c4b4'); rect(g, px, py, pw, 3, hi(0.4)); rect(g, px, py + ph - 4, pw, 4, lo(0.4));
      for (var b = 0; b < 3; b++) {
        var bx = px + pw * (b + 0.5) / 3, by = py + 56;
        circle(g, bx, by + 3, 26, '#3a3a38'); circle(g, bx, by, 26, '#6a6a66'); circle(g, bx, by, 19, '#a81c14');
        g.fillStyle = K.rad(g, bx - 6, by - 7, 1, 20, ['#ff7a5a', '#c82418', '#7a0e08']); circle(g, bx, by, 18, g.fillStyle);
        rect(g, bx - 14, by + 34, 28, 10, '#2a2a28');
      }
      K.text(g, '三つのボタン、ひとつの真実', x + w / 2, y + 272, 13, '#e8dcc0');
      for (var l = 0; l < 3; l++) rect(g, x + 40, y + 292 + l * 10, w - 80 - (l % 2) * 30, 2, 'rgba(232,220,192,0.5)');
      rect(g, x, y + h - 16, w, 16, '#a81c14');
      if (q.model >= 1) { fillP(g, [x + w - 30, y, x + w, y, x + w, y + 34], 'rgba(220,200,170,0.85)'); }
      g.fillStyle = K.lin(g, x, y, x + w, y + h, ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.05)']); g.fillRect(x, y, w, h);
    })();
    // 酒柜（锚点 80-440, 440-800）
    (function () {
      var x = 90, y = 470, w = 340, h = 316;
      var b = box(g, q, R, x, y, w, h, 0.93, { col: '#3a1e0c', t: TX.woodD });
      if (q.light >= 1) K.contact(g, x + w / 2, y + h, w * 0.6, 12, 0.6);
      rect(g, x, y, w, 14, '#2a1408'); rect(g, x, y, w, 2, hi(0.25));
      // 上半：玻璃门 + 酒瓶
      var gx = x + 18, gy = y + 26, gw = w - 36, gh = 170;
      rect(g, gx, gy, gw, gh, '#120806');
      var bt = [['#5a2a0a', 22, 88], ['#1e3a1a', 20, 96], ['#6a3a0e', 26, 76], ['#2a1a2a', 18, 92], ['#7a5a1a', 24, 70], ['#3a0e0a', 20, 86], ['#c8c0a0', 18, 64]];
      var bx = gx + 18;
      for (var k = 0; k < bt.length; k++) { bottle(g, q, bx, gy + gh - 70, bt[k][1], bt[k][2] * 0.7, bt[k][0], { label: k % 2 === 0 }); bx += bt[k][1] + 18; }
      rect(g, gx, gy + gh - 70, gw, 6, '#3a1e0c');
      for (k = 0; k < 6; k++) { var gxx = gx + 20 + k * 46; g.fillStyle = 'rgba(220,230,240,0.35)'; g.beginPath(); g.moveTo(gxx - 10, gy + gh - 52); g.lineTo(gxx + 10, gy + gh - 52); g.lineTo(gxx + 4, gy + gh - 30); g.lineTo(gxx - 4, gy + gh - 30); g.closePath(); g.fill(); rect(g, gxx - 1, gy + gh - 30, 2, 18, 'rgba(220,230,240,0.35)'); rect(g, gxx - 8, gy + gh - 12, 16, 3, 'rgba(220,230,240,0.35)'); }
      rect(g, gx + gw / 2 - 3, gy, 6, gh, '#2a1408');
      g.fillStyle = K.lin(g, gx, gy, gx + gw, gy + gh, ['rgba(220,230,240,0.16)', 'rgba(220,230,240,0)', 'rgba(220,230,240,0.08)']); g.fillRect(gx, gy, gw, gh);
      // 下半：木门
      groove(g, x + 18, y + 214, gw / 2 - 8, h - 232, 4, 0.4); groove(g, x + 26 + gw / 2, y + 214, gw / 2 - 8, h - 232, 4, 0.4);
      circle(g, x + w / 2 - 12, y + 260, 4, '#b8963e'); circle(g, x + w / 2 + 12, y + 260, 4, '#b8963e');
      // 柜顶：白兰地 + 酒杯 + 托盘
      ell(g, x + 120, y - 2, 80, 10, '#8a6a2a'); ell(g, x + 120, y - 4, 74, 8, '#b8963e');
      bottle(g, q, x + 96, y - 6, 40, 112, '#7a3a0a', { label: true, labelCol: '#e8d090', cap: '#c8a050', fill: 0.35 });
      g.fillStyle = 'rgba(230,236,244,0.45)'; g.beginPath(); g.moveTo(x + 136, y - 58); g.quadraticCurveTo(x + 132, y - 30, x + 150, y - 28); g.quadraticCurveTo(x + 168, y - 30, x + 164, y - 58); g.closePath(); g.fill();
      ell(g, x + 150, y - 36, 12, 4, 'rgba(160,80,20,0.6)'); rect(g, x + 149, y - 28, 2, 18, 'rgba(230,236,244,0.5)'); ell(g, x + 150, y - 9, 11, 3, 'rgba(230,236,244,0.5)');
      void b;
    })();
    // 保险柜（锚点 1600-1840, 600-840）
    (function () {
      var x = 1610, y = 610, w = 220, h = 222;
      var b = box(g, q, R, x, y, w, h, 0.9, { col: '#2a3430', t: TX.ironG, topCol: '#3a4440' });
      if (q.light >= 1) K.contact(g, x + w / 2, y + h, w * 0.6, 12, 0.6);
      bevel(g, x + 14, y + 14, w - 28, h - 40, 4, 0.18, 0.5);
      // 拨号盘
      var dcx = x + w * 0.42, dcy = y + h * 0.4;
      circle(g, dcx, dcy, 40, '#1a1e1c'); g.fillStyle = metalGrad(g, dcx - 32, dcy - 32, dcx + 32, dcy + 32, '#b8bcc0'); circle(g, dcx, dcy, 32, g.fillStyle);
      for (var t = 0; t < 40; t++) { var a = t / 40 * TAU; seg(g, dcx + Math.cos(a) * 26, dcy + Math.sin(a) * 26, dcx + Math.cos(a) * (t % 5 ? 30 : 32), dcy + Math.sin(a) * (t % 5 ? 30 : 32), 1, '#2a2a2a'); }
      circle(g, dcx, dcy, 12, '#4a4e52'); rect(g, dcx - 2, dcy - 40, 4, 8, '#c02a20');
      // 把手
      var hx = x + w * 0.76, hy = y + h * 0.42;
      circle(g, hx, hy, 14, '#1a1e1c'); for (var s = 0; s < 3; s++) { var aa = s / 3 * TAU - PI / 2; seg(g, hx, hy, hx + Math.cos(aa) * 30, hy + Math.sin(aa) * 30, 5, '#8a8e92'); circle(g, hx + Math.cos(aa) * 30, hy + Math.sin(aa) * 30, 5, '#b8bcc0'); }
      // 金字铭牌
      rect(g, x + w / 2 - 50, y + h - 66, 100, 22, '#1a1e1c'); K.text(g, 'KUROGANE  1931', x + w / 2, y + h - 55, 11, '#c8a050', { weight: 'bold', font: 'Georgia,serif' });
      rect(g, x + 20, y + h - 20, 22, 20, '#141414'); rect(g, x + w - 42, y + h - 20, 22, 20, '#141414');
      void b;
    })();
    // ---- 高背椅（锚点 800-1120, 400-600）+ 大书桌（锚点 560-1360, 560-760）----
    highChair(g, q, 960, 404, 250, 220, '#4a1812');
    var T0 = 566, T1 = 604, tx0 = 590, tx1 = 1330, nX0 = 556, nX1 = 1364;
    if (q.light >= 1) K.contact(g, 960, 770, 460, 26, 0.6);
    var top = [tx0, T0, tx1, T0, nX1, T1, nX0, T1];
    K.poly(g, top); texFill(g, q, '#4a2410', TX.woodMH, 0, 0, 1.4, 0.4);
    K.poly(g, top); g.fillStyle = K.lin(g, 0, T0, 0, T1, [lo(0.1), hi(0.08)]); g.fill();
    // 桌面的绿呢台垫
    fillP(g, [760, T0 + 4, 1160, T0 + 4, 1176, T1 - 6, 744, T1 - 6], '#1e4a2e');
    g.beginPath(); g.rect(nX0, T1, nX1 - nX0, 22); texFill(g, q, '#3a1c0c', TX.woodDH); rect(g, nX0, T1, nX1 - nX0, 2.5, hi(0.35));
    g.beginPath(); g.rect(nX0 + 8, T1 + 22, nX1 - nX0 - 16, 762 - T1 - 22); texFill(g, q, '#3a1c0c', TX.woodD);
    g.fillStyle = K.lin(g, 0, T1, 0, 762, [hi(0.04), lo(0.35)]); g.fillRect(nX0 + 8, T1 + 22, nX1 - nX0 - 16, 762 - T1 - 22);
    // 抽屉 + 雕刻
    for (i = 0; i < 3; i++) { var dx = nX0 + 26 + i * 270; groove(g, dx, T1 + 36, 236, 50, 4, 0.4); rect(g, dx + 104, T1 + 58, 28, 6, '#b8963e'); }
    groove(g, nX0 + 26, T1 + 104, nX1 - nX0 - 52, 762 - T1 - 126, 5, 0.4);
    rect(g, nX0 + 8, 750, nX1 - nX0 - 16, 12, '#1a0c04');
    // 桌上的东西：台灯、墨水台、名牌、文件
    var BL = bankLamp(g, q, 690, T0 + 20, 1.2);
    (function () {
      rect(g, 900, T0 + 6, 120, 12, '#1a1a1a'); ell(g, 930, T0 + 6, 12, 5, '#2a2a40'); ell(g, 990, T0 + 6, 12, 5, '#3a1414');
      seg(g, 1006, T0 + 4, 1030, T0 - 30, 2.5, '#d8d0c0');
      fillP(g, [1070, T0 + 6, 1170, T0 + 6, 1176, T0 + 22, 1064, T0 + 22], '#2a1a0c'); K.text(g, '所 長', 1120, T0 + 14, 12, '#c8a050', { weight: 'bold' });
      fillP(g, [780, T0 + 8, 880, T0 + 8, 888, T0 + 30, 772, T0 + 30], '#e8e0c8'); fillP(g, [790, T0 + 6, 886, T0 + 4, 892, T0 + 26, 782, T0 + 28], '#f0ead8');
      if (q.model >= 1) for (var l = 0; l < 4; l++) seg(g, 794, T0 + 12 + l * 4, 870, T0 + 10 + l * 4, 1, 'rgba(40,40,60,0.45)');
      rect(g, 1240, T0 - 2, 60, 16, '#5a2a14'); rect(g, 1236, T0 - 10, 60, 10, '#7a3a1c');
    })();

    lightMap(g, q, '#42404c', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,40,50,0.1)'], [1, 'rgba(40,30,24,0.1)']] },
      { x: 960, y: 260, r: 560, ry: 360, c: '#9aaccc', i: 0.4 },
      { x: 690, y: 620, r: 520, ry: 300, c: '#ffcf96', i: 0.6, fall: 0.3 },
      { x: 1580, y: 300, r: 340, ry: 400, c: '#ffd0a0', i: 0.35 },
      { x: 280, y: 500, r: 320, ry: 360, c: '#ffd0a0', i: 0.3 },
      { x: 960, y: 900, r: 900, ry: 220, c: '#a08888', i: 0.22 }
    ]);
    windowGlow(g, q, WN, 0.16);
    shaft(g, q, [610, 354, 1310, 354, 1460, 900, 460, 900], '#b8c8e4', 0.05, 0, 354, 0, 900);
    bankLampGlow(g, q, BL);
    if (q.light >= 2) K.motes(g, K.rng(5991), 20, 600, 300, 800, 400, '#e8eef8', 0.2);
    finish(g, q, { vig: 0.5 });
    void rnd;
  }
  DM.HDBG.def('director_room', {
    draw: function (g, q) { drawDirector(g, q); },
    lights: [LT(690, 560, 220, '#ffcf96', 0.55, 0.02, 'lamp'), LT(960, 240, 380, '#a8b8d8', 0.35, 0, 'window')],
    key: { x: -0.2, color: '#ffd6a8', amb: '#302c38', rim: 0.5 },
    outdoor: false
  });

  /* ================================================================
   * 广播室 broadcast_room
   * ================================================================ */
  function drawBroadcast(g, q) {
    setKey(0.2);
    var i, R = Room(960, 430, 710, 1400), rnd = K.rng(6001);
    // 天花与吸音墙（多孔板）
    rect(g, 0, 0, W, 60, '#2a2a28'); for (i = 0; i < 16; i++) rect(g, i * 124, 0, 2, 60, lo(0.3));
    g.fillStyle = K.lin(g, 0, 0, 0, 60, [lo(0.4), lo(0.1)]); g.fillRect(0, 0, W, 60);
    texRect(g, q, 0, 60, W, R.base - 60, '#b8b2a0', TX.plaster);
    g.fillStyle = K.lin(g, 0, 60, 0, R.base, [[0, lo(0.25)], [0.4, lo(0.05)], [1, lo(0.15)]]); g.fillRect(0, 60, W, R.base - 60);
    (function () {
      var ph = 120;
      for (var y = 70; y < 500; y += ph) for (var x = 0; x < W; x += 160) {
        rect(g, x + 2, y + 2, 156, ph - 4, (x / 160 + y / ph) % 2 ? '#c8c2b0' : '#bcb6a4');
        if (q.model >= 1) { g.fillStyle = 'rgba(60,56,48,0.35)'; for (var hy = y + 10; hy < y + ph - 6; hy += 12) for (var hx = x + 10; hx < x + 156; hx += 12) g.fillRect(hx, hy, 2.2, 2.2); }
        rect(g, x, y, 160, 2, lo(0.3)); rect(g, x, y, 2, ph, lo(0.3));
      }
      g.fillStyle = K.lin(g, 0, 70, 0, 500, [lo(0.2), lo(0.02)]); g.fillRect(0, 70, W, 430);
      weather(g, q, 0, 70, W, 430, { seed: 6002, wet: 0.08, efflor: false });
    })();
    wainscot(g, q, 500, R.base, { col: '#2e2a24', t: TX.woodD, pw: 240 });
    tileFloor(g, q, R, { tile: 90, col: ['#3a4a44', '#2a3430'], seed: 6003 });
    floorAO(g, q, R, 0.45);
    // 窗（锚点 560-1120, 120-320）：俯瞰中央看守所的穹顶
    (function () {
      var x = 570, y = 128, w = 540, h = 184;
      g.beginPath(); g.rect(x - 18, y - 18, w + 36, h + 36); texFill(g, q, '#3a3a36', TX.iron); bevel(g, x - 18, y - 18, w + 36, h + 36, 4, 0.18, 0.45);
      stormView(g, q, x, y, w, h, { kind: 'dome', seed: 6004 });
      for (var c = 1; c < 4; c++) rect(g, x + w * c / 4 - 4, y, 8, h, '#2a2a28');
      rect(g, x, y + h / 2 - 3, w, 6, '#2a2a28');
      rect(g, x - 26, y + h + 16, w + 52, 14, '#6a6660'); rect(g, x - 26, y + h + 16, w + 52, 2, hi(0.25));
      drawBroadcast.WN = { x: x, y: y, w: w, h: h };
    })();
    // 「放送中」灯
    rect(g, 230, 150, 160, 54, '#1a1a1a'); rect(g, 236, 156, 148, 42, '#5a1410'); K.text(g, '放送中', 310, 177, 26, '#c86a5a', { weight: 'bold' });
    // 区域开关面板（锚点 1280-1600, 200-480）
    (function () {
      var x = 1290, y = 210, w = 300, h = 262;
      wallShadow(g, q, x, y, w, h, 0.45);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#4a5450', TX.ironG); bevel(g, x, y, w, h, 5, 0.2, 0.5);
      rect(g, x + 16, y + 14, w - 32, 26, '#e8e2d0'); K.text(g, '場内放送 区域選択', x + w / 2, y + 27, 15, '#1a1a1a', { weight: 'bold' });
      var names = ['一舎', '二舎', '三舎', '四舎', '五舎', '刑場'], on = [1, 1, 0, 1, 1, 1];
      for (var k = 0; k < 6; k++) {
        var cx = x + 38 + (k % 3) * 112, cy = y + 80 + Math.floor(k / 3) * 96;
        rect(g, cx - 4, cy - 8, 76, 64, '#2a302c'); bevel(g, cx - 4, cy - 8, 76, 64, 3, 0.12, 0.4);
        // 拨动开关
        circle(g, cx + 34, cy + 22, 13, '#8a8e8a'); circle(g, cx + 34, cy + 22, 8, '#3a3e3c');
        var up = on[k]; g.fillStyle = metalGrad(g, cx + 30, 0, cx + 38, 0, '#c8ccd0'); g.fillRect(cx + 30, up ? cy - 2 : cy + 22, 8, 24); circle(g, cx + 34, up ? cy - 2 : cy + 46, 5, '#d8dce0');
        circle(g, cx + 6, cy + 4, 5, up ? '#ff5a3a' : '#3a1a14'); 
        rect(g, cx - 4, cy + 58, 76, 20, '#e8e2d0'); K.text(g, names[k], cx + 34, cy + 68, 15, k === 5 ? '#a81c14' : '#1a1a1a', { weight: 'bold' });
      }
      rect(g, x + 20, y + h - 26, 80, 12, '#1a1a1a'); for (var s = 0; s < 4; s++) circle(g, x + 140 + s * 34, y + h - 20, 4, '#b8bcc0');
      // 电缆从面板下垂到桌下
      g.beginPath(); g.moveTo(x + 40, y + h); g.bezierCurveTo(x + 30, y + h + 80, x - 30, y + h + 60, x - 60, 540); stroke(g, 6, '#141414');
      g.beginPath(); g.moveTo(x + 70, y + h); g.bezierCurveTo(x + 70, y + h + 70, x + 10, y + h + 70, x - 20, 540); stroke(g, 5, '#2a1a10');
    })();
    // 墙上的扬声器与时钟
    (function () { var x = 1720, y = 200; rect(g, x, y, 120, 140, '#3a3026'); rect(g, x + 10, y + 10, 100, 120, '#6a6252'); if (q.model >= 1) for (var l = 0; l < 10; l++) rect(g, x + 14, y + 16 + l * 11, 92, 4, '#3a3428'); })();
    wallClock(g, q, 1780, 420, 40, 9, 41);
    // 录音机所在的侧架（锚点 240-440, 440-560）
    (function () {
      var x = 210, y = 566, w = 260, h = 160;
      box(g, q, R, x, y, w, h, 0.93, { col: '#3a3a36', t: TX.iron, topCol: '#5a5a56' });
      for (var d = 0; d < 2; d++) { groove(g, x + 14, y + 20 + d * 70, w - 28, 56, 3, 0.4); rect(g, x + w / 2 - 16, y + 44 + d * 70, 32, 6, '#b8bcc0'); }
      if (q.light >= 1) K.contact(g, x + w / 2, y + h, w * 0.6, 10, 0.5);
      // 开盘录音机
      var dx = 252, dy = 452, dw = 180, dh = 108;
      if (q.light >= 1) softRect(g, dx + 6, dy + 8, dw, dh, 8, 0.4);
      g.fillStyle = K.lin(g, 0, dy, 0, dy + dh, ['#6a6a66', '#3a3a38']); K.rr(g, dx, dy, dw, dh, 6); g.fill();
      rect(g, dx + 6, dy + 6, dw - 12, 64, '#2a2a28');
      for (var r = 0; r < 2; r++) {
        var rx = dx + 46 + r * 88, ry = dy + 38;
        circle(g, rx, ry, 28, '#141414'); circle(g, rx, ry, 26, '#8a6a3a'); circle(g, rx, ry, 10, '#c8ccd0');
        for (var sp = 0; sp < 3; sp++) { var a = sp / 3 * TAU + r; seg(g, rx + Math.cos(a) * 10, ry + Math.sin(a) * 10, rx + Math.cos(a) * 24, ry + Math.sin(a) * 24, 4, '#c8ccd0'); }
        circle(g, rx, ry, 4, '#2a2a28');
      }
      seg(g, dx + 46, dy + 64, dx + 134, dy + 64, 1.5, '#5a3a1a');
      for (var b = 0; b < 5; b++) rect(g, dx + 18 + b * 30, dy + 80, 22, 14, b === 1 ? '#a81c14' : '#c8ccd0');
      rect(g, dx + 4, dy + 1, dw - 8, 2, hi(0.3));
    })();
    // ---- 播音台（锚点 console 400-1200, 520-720；laptop 1200-1440）----
    var T0 = 548, T1 = 590, tx0 = 410, tx1 = 1470, nX0 = 380, nX1 = 1500;
    if (q.light >= 1) K.contact(g, 940, 740, 600, 22, 0.6);
    var top = [tx0, T0, tx1, T0, nX1, T1, nX0, T1];
    K.poly(g, top); texFill(g, q, '#4a3a2a', TX.woodMH, 0, 0, 1.4, 0.4);
    g.beginPath(); g.rect(nX0, T1, nX1 - nX0, 22); texFill(g, q, '#2a2018', TX.woodDH); rect(g, nX0, T1, nX1 - nX0, 2.5, hi(0.35));
    g.beginPath(); g.rect(nX0 + 10, T1 + 22, nX1 - nX0 - 20, 732 - T1 - 22); texFill(g, q, '#2a2018', TX.woodD);
    g.fillStyle = K.lin(g, 0, T1, 0, 732, [hi(0.04), lo(0.35)]); g.fillRect(nX0 + 10, T1 + 22, nX1 - nX0 - 20, 732 - T1 - 22);
    for (i = 0; i < 4; i++) groove(g, nX0 + 26 + i * 274, T1 + 40, 240, 92, 4, 0.4);
    // 调音台（斜面）
    (function () {
      var x0 = 440, x1 = 1160, yb = T1 - 4, yt = 528;
      fillP(g, [x0, yb, x1, yb, x1 - 14, yt, x0 + 14, yt], '#3a3c3a');
      rect(g, x0, yb, x1 - x0, 14, '#2a2c2a'); rect(g, x0, yb, x1 - x0, 1.5, hi(0.25));
      g.fillStyle = K.lin(g, 0, yt, 0, yb, [hi(0.05), lo(0.2)]); K.poly(g, [x0, yb, x1, yb, x1 - 14, yt, x0 + 14, yt]); g.fill();
      var ch = 16;
      for (var c = 0; c < ch; c++) {
        var cx = lerp(x0 + 30, x1 - 30, c / (ch - 1));
        if (cx > 740 && cx < 860) continue;
        rect(g, cx - 1.5, yt + 26, 3, 30, '#141414'); var fy = yt + 30 + ((c * 7) % 5) * 5; rect(g, cx - 7, fy, 14, 8, '#d8dce0');
        circle(g, cx, yt + 12, 5, (c % 4 === 0) ? '#c83a2a' : '#8a8e92'); circle(g, cx, yt + 12, 2, '#1a1a1a');
      }
      // VU 表
      for (var v = 0; v < 2; v++) { var vx = x1 - 170 + v * 80; rect(g, vx, yt - 52, 66, 46, '#1a1a1a'); rect(g, vx + 4, yt - 48, 58, 38, '#e8d8a0'); g.beginPath(); g.arc(vx + 33, yt - 12, 26, PI * 1.15, PI * 1.85); stroke(g, 1, '#3a2a1a'); seg(g, vx + 33, yt - 12, vx + 33 + Math.cos(PI * (1.4 + v * 0.1)) * 24, yt - 12 + Math.sin(PI * (1.4 + v * 0.1)) * 24, 1.5, '#a81c14'); }
    })();
    // 桌上的麦克风（锚点 720-840, 360-560）
    (function () {
      var cx = 790, by = 548;
      if (q.light >= 1) K.contact(g, cx, by, 60, 8, 0.6);
      ell(g, cx, by - 4, 54, 12, '#1a1a1a'); ell(g, cx, by - 8, 50, 10, '#3a3a38');
      g.fillStyle = metalGrad(g, cx - 5, 0, cx + 5, 0, '#a8acb0'); g.fillRect(cx - 5, by - 120, 10, 112);
      rect(g, cx - 14, by - 128, 28, 12, '#2a2a28');
      seg(g, cx, by - 124, cx - 6, by - 140, 6, '#2a2a28');
      // 老式带格栅的话筒
      g.save(); g.translate(cx - 8, by - 178);
      g.fillStyle = metalGrad(g, -36, 0, 36, 0, '#c8ccd0'); K.rr(g, -36, -50, 72, 96, 30); g.fill();
      g.save(); K.rr(g, -30, -44, 60, 84, 26); g.clip(); g.fillStyle = '#3a3c3e'; g.fillRect(-30, -44, 60, 84);
      if (q.model >= 1) for (var l = 0; l < 12; l++) rect(g, -30, -40 + l * 7, 60, 3, '#8a8e92');
      g.restore();
      rect(g, -36, -6, 72, 10, '#d8dce0'); K.text(g, 'ON AIR', 0, -1, 8, '#a81c14', { weight: 'bold', font: 'Arial,sans-serif' });
      g.restore();
      g.beginPath(); g.moveTo(cx, by - 10); g.bezierCurveTo(cx + 40, by + 4, cx + 80, by - 4, cx + 120, by + 4); stroke(g, 3, '#141414');
    })();
    // 笔记本电脑（锚点 1200-1440, 520-664）+ USB 白盒（锚点 1420-1468, 600-640）
    (function () {
      var bx0 = 1210, bx1 = 1430, by = 586, ty = 564;
      if (q.light >= 1) K.contact(g, 1320, by + 4, 120, 10, 0.6);
      // 屏幕（锁屏，黑底 + 时间）
      fillP(g, [bx0 + 14, ty - 2, bx1 - 14, ty - 2, bx1 - 22, ty - 132, bx0 + 22, ty - 132], '#141618');
      fillP(g, [bx0 + 22, ty - 8, bx1 - 22, ty - 8, bx1 - 30, ty - 124, bx0 + 30, ty - 124], '#0a1420');
      g.fillStyle = K.lin(g, 0, ty - 124, 0, ty - 8, ['#14243a', '#0a1018']); K.poly(g, [bx0 + 22, ty - 8, bx1 - 22, ty - 8, bx1 - 30, ty - 124, bx0 + 30, ty - 124]); g.fill();
      K.text(g, '03:14', 1320, ty - 84, 26, 'rgba(220,232,250,0.85)', { font: 'Arial,sans-serif' });
      g.fillStyle = 'rgba(220,232,250,0.5)'; K.rr(g, 1270, ty - 56, 100, 14, 7); g.fill();
      circle(g, 1320, ty - 26, 6, 'rgba(220,232,250,0.4)'); rect(g, 1316, ty - 26, 8, 8, 'rgba(220,232,250,0.5)');
      // 键盘底座
      fillP(g, [bx0 + 14, ty, bx1 - 14, ty, bx1, by, bx0, by], '#1e2022');
      if (q.model >= 1) for (var r = 0; r < 3; r++) for (var c = 0; c < 12; c++) { var kx = lerp(bx0 + 26, bx1 - 34, c / 11) + r * 2, ky = ty + 3 + r * 5; rect(g, kx, ky, 12, 3.4, '#2e3032'); }
      rect(g, bx0, by, bx1 - bx0, 4, '#0e0e10'); rect(g, bx0, by, bx1 - bx0, 1, hi(0.2));
      // 侧面的 USB 口与白色小盒
      g.fillStyle = '#e8eaec'; K.rr(g, 1430, by - 18, 32, 16, 3); g.fill(); rect(g, 1426, by - 12, 6, 6, '#8a8e92');
      rect(g, 1432, by - 18, 28, 2, hi(0.5)); circle(g, 1452, by - 10, 1.6, '#4ac8ff');
      seg(g, 1440, by - 20, 1440, by - 20, 1, 'rgba(0,0,0,0)');
    })();
    // 椅子（播音员座椅，背对我们）
    (function () {
      var cx = 790, y = 640;
      g.fillStyle = K.lin(g, 0, y, 0, y + 150, ['#3a3a40', '#1a1a1e']); K.rr(g, cx - 90, y, 180, 150, 20); g.fill();
      rect(g, cx - 90, y + 6, 180, 3, hi(0.18));
      g.fillStyle = cylGrad(g, cx - 8, 16, '#6a6e72'); g.fillRect(cx - 8, y + 150, 16, 80);
      for (var l = 0; l < 3; l++) { var a = PI * (0.15 + l * 0.35); seg(g, cx, y + 228, cx + Math.cos(a) * 90, y + 238 + Math.sin(a) * 18, 7, '#2a2c2e'); circle(g, cx + Math.cos(a) * 90, y + 244 + Math.sin(a) * 18, 9, '#141414'); }
      if (q.light >= 1) K.contact(g, cx, y + 250, 110, 12, 0.5);
    })();
    var F1 = fluoLamp(g, q, 360, 66, 360), F2 = fluoLamp(g, q, 1200, 66, 360, false);
    var WN = drawBroadcast.WN;
    lightMap(g, q, '#3e404c', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,44,54,0.12)'], [1, 'rgba(30,30,30,0.12)']] },
      { x: 540, y: 300, r: 760, ry: 640, c: '#eef4f8', i: 0.48, fall: 0.3 },
      { x: 840, y: 230, r: 520, ry: 280, c: '#9aaccc', i: 0.35 },
      { x: 1320, y: 500, r: 260, ry: 160, c: '#6a90c8', i: 0.35 },
      { x: 1440, y: 340, r: 320, ry: 260, c: '#ffd8a8', i: 0.22 }
    ]);
    fluoGlow(g, q, F1, 0.6); fluoGlow(g, q, F2, 0.6);
    windowGlow(g, q, WN, 0.12);
    if (q.light >= 1) { K.glow(g, 1320, 500, 120, '#5a8ad8', 0.2); K.glow(g, 310, 177, 90, '#ff4a3a', 0.12); }
    finish(g, q, { vig: 0.5 });
    void rnd;
  }
  DM.HDBG.def('broadcast_room', {
    draw: function (g, q) { drawBroadcast(g, q); },
    lights: [LT(540, 90, 280, '#eef4ff', 0.45, 0.05, 'lamp'), LT(1320, 480, 120, '#6a90c8', 0.3, 0.02, 'screen'), LT(840, 220, 300, '#a8b8d8', 0.25, 0, 'window')],
    key: { x: -0.1, color: '#e8eef4', amb: '#30323e', rim: 0.45 },
    outdoor: false
  });

  /* ================================================================
   * 资料室 archive
   * ================================================================ */
  function drawArchive(g, q) {
    setKey(0.3);
    var i, R = Room(1000, 430, 720, 1400), rnd = K.rng(6101);
    adminShell(g, q, R, { ceil: 60, wain: 560, seed: 6102, wallCol: '#a89c7c', wallT: TX.plasterC, pw: 220 });
    plankFloor(g, q, R, { pw: 70, seed: 6103 });
    floorAO(g, q, R, 0.45);
    // 墙板上的图纸与旧照片（锚点 720-1520, 120-440）
    (function () {
      var x = 730, y = 130, w = 780, h = 300;
      wallShadow(g, q, x, y, w, h, 0.4);
      g.beginPath(); g.rect(x - 12, y - 12, w + 24, h + 24); texFill(g, q, '#3a2210', TX.woodDH); bevel(g, x - 12, y - 12, w + 24, h + 24, 4, 0.2, 0.45);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#6a5434', TX.khaki); g.fillStyle = lo(0.2); g.fillRect(x, y, w, h);
      // 大张蓝图：放射状监舍的平面图
      var bx = x + 24, by = y + 20, bw = 330, bh = 250;
      g.save(); g.translate(bx + bw / 2, by + bh / 2); g.rotate(-0.02);
      rect(g, -bw / 2 + 4, -bh / 2 + 6, bw, bh, lo(0.3));
      g.fillStyle = K.lin(g, 0, -bh / 2, 0, bh / 2, ['#2a4a7a', '#1e3a64']); g.fillRect(-bw / 2, -bh / 2, bw, bh);
      g.strokeStyle = 'rgba(220,232,250,0.75)'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 30, 34, 0, TAU); g.stroke();
      for (var k = 0; k < 5; k++) { var a = PI + (k + 0.5) / 5 * PI; g.save(); g.translate(Math.cos(a) * 34, 30 + Math.sin(a) * 34); g.rotate(a + PI / 2); g.strokeRect(-12, -96, 24, 96); for (var c = 1; c < 7; c++) seg(g, -12, -c * 13, 12, -c * 13, 0.8, 'rgba(220,232,250,0.45)'); g.restore(); }
      g.strokeRect(-bw / 2 + 10, -bh / 2 + 10, bw - 20, bh - 20);
      K.text(g, '不歸谷監獄 配置圖', 0, bh / 2 - 24, 14, 'rgba(220,232,250,0.85)', { weight: 'bold' });
      rect(g, bw / 2 - 80, bh / 2 - 46, 64, 30, 'rgba(220,232,250,0.12)');
      g.restore();
      // 旧照片若干（钉在板上）
      var ph = [[380, 24, 120, 86, -0.04], [520, 30, 100, 76, 0.05], [640, 22, 110, 82, -0.02], [390, 140, 104, 78, 0.03], [512, 130, 130, 96, -0.05], [660, 140, 96, 120, 0.02]];
      for (var p = 0; p < ph.length; p++) {
        var P = ph[p], px = x + P[0], py = y + P[1];
        g.save(); g.translate(px + P[2] / 2, py + P[3] / 2); g.rotate(P[4]);
        rect(g, -P[2] / 2 + 3, -P[3] / 2 + 4, P[2], P[3], lo(0.35));
        rect(g, -P[2] / 2, -P[3] / 2, P[2], P[3], '#e8dcc0');
        var ix = -P[2] / 2 + 6, iy = -P[3] / 2 + 6, iw = P[2] - 12, ih = P[3] - 18;
        g.fillStyle = K.lin(g, 0, iy, 0, iy + ih, ['#7a7060', '#4a4236']); g.fillRect(ix, iy, iw, ih);
        // 内容：建筑、人群、山
        if (p % 3 === 0) { fillP(g, [ix, iy + ih, ix + iw * 0.2, iy + ih * 0.5, ix + iw * 0.5, iy + ih * 0.35, ix + iw * 0.8, iy + ih * 0.5, ix + iw, iy + ih], '#3a3428'); rect(g, ix + iw * 0.3, iy + ih * 0.55, iw * 0.4, ih * 0.45, '#5a4a3a'); }
        else if (p % 3 === 1) { for (var m = 0; m < 6; m++) { var mx = ix + iw * (m + 0.5) / 6; ell(g, mx, iy + ih * 0.5, iw * 0.04, ih * 0.08, '#2a2620'); rect(g, mx - iw * 0.05, iy + ih * 0.58, iw * 0.1, ih * 0.42, '#2a2620'); } }
        else { g.beginPath(); g.arc(ix + iw / 2, iy + ih, iw * 0.4, PI, TAU); g.fillStyle = '#3a3428'; g.fill(); rect(g, ix + iw * 0.46, iy + ih * 0.2, iw * 0.08, ih * 0.4, '#2a2620'); }
        g.fillStyle = 'rgba(160,120,60,0.25)'; g.fillRect(ix, iy, iw, ih);
        circle(g, 0, -P[3] / 2 + 3, 4, p % 2 ? '#c83a2a' : '#c8a050');
        g.restore();
      }
      // 红线（连接照片的线）
      seg(g, x + 440, y + 30, x + 560, y + 150, 1.5, 'rgba(180,30,20,0.7)'); seg(g, x + 570, y + 36, x + 700, y + 150, 1.5, 'rgba(180,30,20,0.7)');
    })();
    // 档案柜（锚点 40-640, 160-840）
    (function () {
      for (var c = 0; c < 3; c++) {
        var x = 46 + c * 198, y = 170 + (c === 2 ? 30 : 0), w = 190, h = 840 - y;
        var b = box(g, q, R, x, y, w, h - 20, 0.95, { col: c === 1 ? '#5a5e56' : '#4a4e48', t: TX.steelV, topCol: '#6a6e66', frontLo: 0.4 });
        var nd = 5, dh = (h - 50) / nd;
        for (var d = 0; d < nd; d++) {
          var dy = y + 12 + d * dh;
          rect(g, x + 10, dy, w - 20, dh - 10, K.shade(c === 1 ? '#5a5e56' : '#4a4e48', -0.05)); bevel(g, x + 10, dy, w - 20, dh - 10, 3, 0.16, 0.45);
          rect(g, x + w / 2 - 34, dy + 22, 68, 24, '#2a2c2a'); rect(g, x + w / 2 - 30, dy + 25, 60, 18, '#e8e0c8');
          if (q.model >= 1) K.text(g, ['明治', '大正', '昭和', '平成', '令和', '執行', '名簿', '看守', '医務', '雑'][(c * 3 + d) % 10], x + w / 2, dy + 34, 12, '#2a1a0a', { weight: 'bold' });
          g.fillStyle = metalGrad(g, x + w / 2 - 30, 0, x + w / 2 + 30, 0, '#b8bcc0'); g.fillRect(x + w / 2 - 28, dy + 56, 56, 9);
          if (c === 0 && d === 2) { rect(g, x + 10, dy + dh - 14, w - 20, 26, '#3a3e38'); for (var f = 0; f < 8; f++) rect(g, x + 22 + f * 19, dy + dh - 28, 14, 18, f % 3 ? '#d8ccac' : '#c8b890'); }
        }
        if (q.light >= 1) K.contact(g, x + w / 2, 840, w * 0.6, 12, 0.55);
        void b;
      }
      // 柜顶堆着的纸箱和卷宗
      rect(g, 60, 116, 140, 54, '#8a6a42'); rect(g, 60, 116, 140, 4, hi(0.2)); rect(g, 100, 120, 60, 8, '#c8b890');
      rect(g, 270, 130, 100, 40, '#7a5a36'); rect(g, 420, 166, 120, 34, '#9a7a4a');
    })();
    // 窗（锚点 1600-1880, 160-480）+ 窗台上的地球仪
    var WN = archWindow(g, q, 1610, 170, 260, 290, { seed: 6110, kind: 'trees', cols: 2, rows: 3, arch: 80, nbars: 4, horizon: 0.7 });
    (function () {
      var cx = 1740, by = 476;
      ell(g, cx, by, 34, 8, '#3a2210'); seg(g, cx, by, cx, by - 30, 6, '#5a3a1a');
      g.beginPath(); g.arc(cx, by - 86, 58, PI * 0.25, PI * 1.75); stroke(g, 5, '#b8963e');
      g.fillStyle = K.rad(g, cx - 16, by - 102, 4, 56, ['#c8d0a0', '#7a8a5a', '#3a4a2a']); circle(g, cx, by - 86, 50, g.fillStyle);
      g.save(); g.beginPath(); g.arc(cx, by - 86, 50, 0, TAU); g.clip();
      g.fillStyle = '#4a6a8a'; g.globalAlpha = 0.85; g.fillRect(cx - 50, by - 136, 100, 100); g.globalAlpha = 1;
      blobPath(g, cx - 10, by - 96, 20, 26, K.rng(6111), 10, 0.5); g.fillStyle = '#b8a870'; g.fill();
      blobPath(g, cx + 26, by - 72, 14, 18, K.rng(6112), 10, 0.5); g.fillStyle = '#a89860'; g.fill();
      g.fillStyle = K.rad(g, cx + 20, by - 70, 10, 60, ['rgba(0,0,0,0)', lo(0.5)]); g.fillRect(cx - 50, by - 136, 100, 100);
      g.restore();
      circle(g, cx - 18, by - 108, 8, 'rgba(255,255,255,0.3)');
    })();
    // 阅览桌（锚点 680-1480, 600-760）
    var T0 = 606, T1 = 650, tx0 = 700, tx1 = 1460, nX0 = 676, nX1 = 1484;
    if (q.light >= 1) K.contact(g, 1080, 900, 480, 36, 0.55);
    var top = [tx0, T0, tx1, T0, nX1, T1, nX0, T1];
    K.poly(g, top); texFill(g, q, '#4a2c16', TX.woodMH, 0, 0, 1.4, 0.4);
    K.poly(g, top); g.fillStyle = K.lin(g, 0, T0, 0, T1, [lo(0.12), hi(0.06)]); g.fill();
    g.beginPath(); g.rect(nX0, T1, nX1 - nX0, 26); texFill(g, q, '#3a2210', TX.woodDH); rect(g, nX0, T1, nX1 - nX0, 2.5, hi(0.35));
    for (i = 0; i < 2; i++) { var lx = i ? nX1 - 40 : nX0 + 10; g.fillStyle = cylGrad(g, lx, 30, '#2a180a'); g.fillRect(lx, T1 + 26, 30, 900 - T1 - 26); }
    rect(g, nX0 + 40, T1 + 26, nX1 - nX0 - 80, 30, '#24140a');
    // 桌上：皮面执行记录簿（锚点 920-1160, 560-640）
    openBook(g, q, [936, 584, 1144, 584, 1160, 636, 920, 636], { seed: 6120, lines: 10, cover: '#3a0e0a', paper: '#e0d2b0', ink: 'rgba(40,20,10,0.75)' });
    if (q.model >= 1) { rect(g, 1036, 636, 6, 30, '#a81c14'); fillP(g, [1036, 666, 1042, 666, 1039, 660], '#a81c14'); }
    // 其他：堆叠的卷宗、放大镜、台灯
    (function () {
      for (var s = 0; s < 4; s++) { var sy = 640 - s * 12; fillP(g, [760 - s * 2, sy, 880 - s * 2, sy, 886, sy - 12, 766, sy - 12], ['#c8b890', '#8a6a42', '#d8ccac', '#6a4a2a'][s]); rect(g, 760 - s * 2, sy, 120, 2, lo(0.3)); }
      g.beginPath(); g.arc(1250, 624, 22, 0, TAU); stroke(g, 5, '#3a2a1a'); circle(g, 1250, 624, 18, 'rgba(220,230,240,0.25)'); seg(g, 1266, 640, 1310, 646, 8, '#2a1a0e');
    })();
    var BL = bankLamp(g, q, 1380, 624, 1.2);
    // 椅子（近处，靠背）
    (function () {
      var cx = 1040, y = 720;
      g.beginPath(); g.rect(cx - 110, y, 220, 26); texFill(g, q, '#3a2210', TX.woodMH); rect(g, cx - 110, y, 220, 2, hi(0.3));
      for (var s = 0; s < 4; s++) { g.fillStyle = cylGrad(g, cx - 90 + s * 56, 12, '#3a2210'); g.fillRect(cx - 90 + s * 56, y + 26, 12, 120); }
      g.fillStyle = cylGrad(g, cx - 116, 18, '#2a180a'); g.fillRect(cx - 116, y - 10, 18, 360); g.fillStyle = cylGrad(g, cx + 98, 18, '#2a180a'); g.fillRect(cx + 98, y - 10, 18, 360);
      rect(g, cx - 110, y + 140, 220, 14, '#2a180a');
    })();
    var B1 = bulbLamp(g, q, 1080, 300, { s: 1.15, top: 60 });
    lightMap(g, q, '#423e4a', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,40,50,0.1)'], [1, 'rgba(40,30,24,0.12)']] },
      { x: 1740, y: 320, r: 380, ry: 420, c: '#9aaccc', i: 0.4 },
      { x: 1080, y: 470, r: 640, ry: 520, c: '#ffcf96', i: 0.55, fall: 0.3 },
      { x: 1380, y: 650, r: 360, ry: 200, c: '#ffcf96', i: 0.4 },
      { x: 340, y: 500, r: 420, ry: 460, c: '#b8a890', i: 0.22 }
    ]);
    windowGlow(g, q, WN, 0.16);
    shaft(g, q, [1620, 460, 1860, 460, 1640, 1000, 1200, 1000], '#b8c8e4', 0.06, 0, 460, 0, 1000);
    bulbGlow(g, q, B1, 0.6); bankLampGlow(g, q, BL, 0.9);
    if (q.light >= 2) K.motes(g, K.rng(6191), 34, 700, 200, 1100, 600, '#f0e8d8', 0.25);
    finish(g, q, { vig: 0.5 });
    void rnd;
  }
  DM.HDBG.def('archive', {
    draw: function (g, q) { drawArchive(g, q); },
    lights: [LT(1080, 310, 220, '#ffcf96', 0.55, 0.03, 'lamp'), LT(1380, 580, 160, '#ffcf96', 0.4, 0.02, 'lamp'), LT(1740, 320, 260, '#a8b8d8', 0.3, 0, 'window')],
    key: { x: 0.3, color: '#ffd6a8', amb: '#322e3a', rim: 0.5 },
    outdoor: false
  });

  /* ================================================================
   * 接见室 visiting_room（访客一侧，隔着厚玻璃）
   * ================================================================ */
  function drawVisiting(g, q) {
    setKey(0);
    var i, R = Room(960, 440, 720, 1400), rnd = K.rng(6201);
    // 访客侧的墙（两侧）
    ceilBeams(g, q, 60, { beams: false, col: '#3a3a36' });
    var WB = R.base + 140;
    texRect(g, q, 0, 60, W, WB - 60, '#7a8a7c', TX.plasterG);
    g.fillStyle = K.lin(g, 0, 60, 0, WB, [[0, lo(0.3)], [0.4, lo(0.05)], [1, lo(0.2)]]); g.fillRect(0, 60, W, WB - 60);
    weather(g, q, 0, 60, W, WB - 60, { seed: 6202, wet: 0.1 });
    dado(g, q, 0, 560, W, WB - 560, { seed: 6203, col: '#5a6a5e', t: TX.plasterG, noPeel: true });
    if (q.model >= 1) { var nt = K.rng(6204); for (var nn = 0; nn < 3; nn++) { var nx = nn < 2 ? 80 + nn * 150 : 1620, ny = 200 + nn * 60; wallShadow(g, q, nx, ny, 110, 150, 0.3); rect(g, nx, ny, 110, 150, '#e8e2d0'); rect(g, nx + 10, ny + 12, 90, 10, '#2a2a2a'); for (var ln = 0; ln < 9; ln++) rect(g, nx + 10, ny + 34 + ln * 11, 90 - nt.int(0, 30), 2, 'rgba(30,30,30,0.5)'); circle(g, nx + 55, ny + 4, 3, '#c02020'); } }
    // 玻璃后面：受刑者一侧（更窄更暗的房间）
    var GX = 400, GY = 120, GW = 1120, GH = 520;
    (function () {
      g.save(); g.beginPath(); g.rect(GX, GY, GW, GH); g.clip();
      var vx = 960, vy = 400, k = 0.6;
      function P(x, y) { return [vx + (x - vx) * k, vy + (y - vy) * k]; }
      var a = P(GX, GY), b = P(GX + GW, GY + GH + 80);
      // 远墙
      texRect(g, q, a[0], a[1], b[0] - a[0], b[1] - a[1], '#5a665e', TX.plasterG);
      g.fillStyle = lo(0.25); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      // 侧墙、天花、地板
      fillP(g, [GX, GY, a[0], a[1], a[0], b[1], GX, GY + GH + 80], '#3a4640'); fillP(g, [GX + GW, GY, b[0], a[1], b[0], b[1], GX + GW, GY + GH + 80], '#33403a');
      fillP(g, [GX, GY, GX + GW, GY, b[0], a[1], a[0], a[1]], '#2a2a28');
      fillP(g, [GX, GY + GH + 80, GX + GW, GY + GH + 80, b[0], b[1], a[0], b[1]], '#3a3a36');
      // 远处的铁门（锚点 840-1080, 200-600）
      ironDoor(g, q, 850, 206, 220, b[1] - 206, { col: '#3e5048', seed: 6205, slot: false, peep: true });
      rect(g, 900, 214, 120, 20, '#e8e2d0'); K.text(g, '被収容者通路', 960, 224, 13, '#1a1a1a', { weight: 'bold' });
      // 受刑者一侧的椅子（空着）
      g.fillStyle = cylGrad(g, 890, 140, '#3a3a38'); g.fillRect(890, 500, 140, 14); rect(g, 896, 514, 8, 80, '#1a1a1a'); rect(g, 1016, 514, 8, 80, '#1a1a1a'); rect(g, 890, 430, 140, 60, '#2e2e2c'); rect(g, 896, 490, 8, 16, '#1a1a1a'); rect(g, 1016, 490, 8, 16, '#1a1a1a');
      // 另一侧的台面
      fillP(g, [GX, GY + GH - 40, GX + GW, GY + GH - 40, GX + GW, GY + GH + 80, GX, GY + GH + 80], '#4a4a44');
      // 小灯
      var L = bulbLamp(g, q, 960, 160, { s: 0.8, top: GY, shadeCol: '#3a3a38' });
      g.fillStyle = K.rad(g, 960, 300, 10, 520, ['rgba(255,220,160,0.12)', 'rgba(0,0,0,0.4)']); g.fillRect(GX, GY, GW, GH);
      bulbGlow(g, q, L, 0.4);
      g.restore();
    })();
    // 玻璃（锚点 400-1520, 120-800）：厚玻璃 + 铝框 + 反光
    (function () {
      // 框
      g.fillStyle = metalGrad(g, GX - 24, 0, GX, 0, '#8a8e8a'); g.fillRect(GX - 24, GY - 24, 24, GH + 140);
      g.fillStyle = metalGrad(g, GX + GW, 0, GX + GW + 24, 0, '#8a8e8a'); g.fillRect(GX + GW, GY - 24, 24, GH + 140);
      g.fillStyle = metalGrad(g, 0, GY - 24, 0, GY, '#8a8e8a'); g.fillRect(GX - 24, GY - 24, GW + 48, 24);
      for (var mu = 0; mu < 2; mu++) { var mx = GX + GW * (mu ? 0.75 : 0.25); rect(g, mx - 6, GY, 12, GH, '#7a7e7a'); rect(g, mx - 6, GY, 2, GH, hi(0.3)); }
      // 玻璃的绿色调与反光
      g.fillStyle = 'rgba(140,180,170,0.12)'; g.fillRect(GX, GY, GW, GH);
      if (q.light >= 1) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (var r = 0; r < 4; r++) { var rx = GX + 80 + r * 280 + (r % 2) * 40; fillP(g, [rx, GY, rx + 70, GY, rx - 60, GY + GH, rx - 130, GY + GH], 'rgba(200,220,230,' + (0.04 + (r % 2) * 0.03) + ')'); }
        g.restore();
      }
      // 访客侧的映像：天花灯在玻璃中的倒影
      K.glow(g, 960 + 300, GY + 40, 30, '#fff0d0', 0.18);
      // 指纹与擦痕
      if (q.model >= 1) for (var f = 0; f < 6; f++) { g.save(); blobPath(g, rnd.range(GX + 100, GX + GW - 100), rnd.range(GY + 260, GY + GH - 60), rnd.range(14, 30), rnd.range(10, 20), rnd, 10, 0.5); g.fillStyle = 'rgba(230,236,240,0.06)'; g.fill(); g.restore(); }
      // 通话孔（锚点 880-1040, 440-520）：一圈小孔
      var hx = 960, hy = 480;
      circle(g, hx, hy, 46, 'rgba(200,210,210,0.2)'); g.beginPath(); g.arc(hx, hy, 46, 0, TAU); stroke(g, 3, '#8a8e8a');
      for (var ring = 0; ring < 4; ring++) { var n = ring === 0 ? 1 : ring * 8; for (var h2 = 0; h2 < n; h2++) { var a = h2 / n * TAU; circle(g, hx + Math.cos(a) * ring * 11, hy + Math.sin(a) * ring * 11, 3.4, '#1a1e1e'); circle(g, hx + Math.cos(a) * ring * 11 - 1, hy + Math.sin(a) * ring * 11 - 1, 1.2, 'rgba(255,255,255,0.3)'); } }
    })();
    // 台面（锚点 400-1520, 640-720）
    (function () {
      var y0 = 640, y1 = 680;
      fillP(g, [GX - 24, y0, GX + GW + 24, y0, GX + GW + 70, y1, GX - 70, y1], '#5a5a54');
      K.poly(g, [GX - 24, y0, GX + GW + 24, y0, GX + GW + 70, y1, GX - 70, y1]); texFill(g, q, '#5a5a54', TX.concW, 0, 0, 1, 1, 0.5);
      g.beginPath(); g.rect(GX - 70, y1, GW + 140, 20); texFill(g, q, '#4a4a44', TX.concW); rect(g, GX - 70, y1, GW + 140, 2, hi(0.3));
      g.beginPath(); g.rect(GX - 60, y1 + 20, GW + 120, R.base + 140 - y1 - 20); texFill(g, q, '#3a4640', TX.plasterG); g.fillStyle = lo(0.35); g.fillRect(GX - 60, y1 + 20, GW + 120, R.base + 140 - y1 - 20);
      // 隔板（访客座位之间）
      for (var p = 0; p < 2; p++) { var px = p ? 1300 : 620; fillP(g, [px - 8, 580, px + 8, 580, px + 16, y1, px - 16, y1], '#6a6e6a'); rect(g, px - 8, 580, 16, 3, hi(0.3)); }
      // 台面上的东西：登记卡与圆珠笔（链子）
      fillP(g, [1100, 650, 1180, 650, 1190, 668, 1094, 668], '#e8e0c8');
      seg(g, 1200, 662, 1240, 664, 4, '#2a3a6a'); g.beginPath(); g.moveTo(1240, 664); g.quadraticCurveTo(1270, 690, 1300, 672); stroke(g, 1.5, '#a8acb0');
    })();
    // 计时器（锚点 1520-1640, 80-200）
    (function () {
      var x = 1530, y = 86, w = 104, h = 108;
      wallShadow(g, q, x, y, w, h, 0.4);
      g.fillStyle = K.lin(g, 0, y, 0, y + h, ['#e8e4d8', '#b8b4a8']); K.rr(g, x, y, w, h, 8); g.fill();
      rect(g, x + 10, y + 12, w - 20, 50, '#141414');
      K.text(g, '29:41', x + w / 2, y + 38, 24, '#ff5a3a', { font: '"Courier New",monospace', weight: 'bold' });
      K.text(g, '面会時間', x + w / 2, y + 80, 13, '#2a2a2a', { weight: 'bold' });
      circle(g, x + 20, y + 96, 4, '#a81c14');
    })();
    // 地板
    var fl = [0, R.base + 140, W, R.base + 140, W, H, 0, H];
    K.poly(g, fl); g.fillStyle = K.lin(g, 0, R.base + 140, 0, H, ['#2a2e2c', '#3a403c']); g.fill();
    if (q.tex > 0) { K.poly(g, fl); texFill(g, q, '#3a403c', TX.concrete, 0, 0, 1, 0.5, 0.4); }
    if (q.light >= 1) { g.fillStyle = K.lin(g, 0, R.base + 140, 0, R.base + 200, [lo(0.4), lo(0)]); g.fillRect(0, R.base + 140, W, 60); }
    // 访客座椅（锚点 800-1120, 720-960）：近处的折叠椅
    (function () {
      var cx = 960, sy = 836;
      if (q.light >= 1) K.contact(g, cx, 1000, 170, 20, 0.6);
      // 椅背
      g.fillStyle = metalGrad(g, cx - 120, 0, cx + 120, 0, '#8a8e92'); 
      rect(g, cx - 122, 720, 12, sy - 720 + 10, g.fillStyle); rect(g, cx + 110, 720, 12, sy - 720 + 10, g.fillStyle);
      g.fillStyle = K.lin(g, 0, 726, 0, 800, ['#7a8ea2', '#4a5a6a']); K.rr(g, cx - 116, 726, 232, 70, 10); g.fill(); rect(g, cx - 110, 730, 220, 3, hi(0.25));
      // 座面
      fillP(g, [cx - 120, sy, cx + 120, sy, cx + 132, sy + 34, cx - 132, sy + 34], '#6a7e92');
      rect(g, cx - 132, sy + 34, 264, 10, '#1e262e');
      // 腿
      seg(g, cx - 120, sy + 40, cx - 140, 1000, 8, '#6a6e72'); seg(g, cx + 120, sy + 40, cx + 140, 1000, 8, '#6a6e72');
      seg(g, cx - 100, sy + 40, cx - 70, 990, 6, '#4a4e52'); seg(g, cx + 100, sy + 40, cx + 70, 990, 6, '#4a4e52');
    })();
    var B1 = bulbLamp(g, q, 960, 50, { s: 1.1, top: 0 });
    lightMap(g, q, '#3c4048', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,44,54,0.12)'], [1, 'rgba(30,30,30,0.12)']] },
      { x: 960, y: 300, r: 900, ry: 700, c: '#ffd8a8', i: 0.45, fall: 0.25 },
      { x: 960, y: 760, r: 500, ry: 260, c: '#ffcf96', i: 0.3 },
      { x: 960, y: 420, r: 400, ry: 300, c: '#c8e0d8', i: 0.2 }
    ]);
    bulbGlow(g, q, B1, 0.5);
    finish(g, q, { vig: 0.55 });
  }
  DM.HDBG.def('visiting_room', {
    draw: function (g, q) { drawVisiting(g, q); },
    lights: [LT(960, 70, 300, '#ffd8a8', 0.5, 0.04, 'lamp')],
    key: { x: 0, color: '#ffe0b8', amb: '#30343c', rim: 0.45 },
    outdoor: false
  });

  /* ================================================================
   * 舍房走廊 cellblock（两层挑空，一点透视）
   * ================================================================ */
  function drawCellblock(g, q) {
    setKey(0);
    var i, d, rnd = K.rng(6301);
    var VX = 960, VY = 330, HW = 520, FY = 280, F2 = -100, CY = -470, DF = 0.34;
    function P(X, Y, dd) { return [VX + X * dd, VY + Y * dd]; }
    function quad(X0, Y0, X1, Y1, d0, d1, wallX) { // 侧墙上的矩形（Y0..Y1 高度，d0..d1 深度）
      var a = P(wallX, Y0, d0), b = P(wallX, Y0, d1), c = P(wallX, Y1, d1), e = P(wallX, Y1, d0); return [a[0], a[1], b[0], b[1], c[0], c[1], e[0], e[1]];
    }
    var DN = 3.2;
    // 天花（拱形木梁天花的暗面）
    fillP(g, [0, 0, W, 0].concat(P(HW, CY, DF), P(-HW, CY, DF)), '#16120f');
    for (d = 0.4; d < 3; d += 0.32) { var a1 = P(-HW, CY, d), b1 = P(HW, CY, d); seg(g, a1[0], a1[1], b1[0], b1[1], Math.max(2, 10 * d), '#0c0806'); }
    // 尽头墙（高窗 + 木百叶窗）
    var e0 = P(-HW, CY, DF), e1 = P(HW, FY, DF);
    g.beginPath(); g.rect(e0[0], e0[1], e1[0] - e0[0], e1[1] - e0[1]); texFill(g, q, '#6a2c1c', TX.brickS, 0, 0, DF * 1.6, DF * 1.6);
    g.fillStyle = lo(0.3); g.fillRect(e0[0], e0[1], e1[0] - e0[0], e1[1] - e0[1]);
    var WN = { x: 872, y: 206, w: 176, h: 184 };
    (function () {
      var x = WN.x, y = WN.y, w = WN.w, h = WN.h;
      rect(g, x - 10, y - 10, w + 20, h + 20, '#2a1810');
      stormView(g, q, x, y, w, h, { kind: 'trees', seed: 6302, horizon: 0.8 });
      for (var b = 1; b < 5; b++) rect(g, x + w * b / 5 - 3, y, 6, h, '#1e2020');
      // 外侧的木百叶窗：左扇半开、右扇合着（锚点 shutter 848-1072, 192-416）
      var sw = w / 2;
      g.beginPath(); g.rect(x + sw, y - 2, sw + 6, h + 4); texFill(g, q, '#4a4030', TX.woodLV); g.fillStyle = lo(0.35); g.fill();
      for (var s = 0; s < 14; s++) { var sy = y + 6 + s * (h - 10) / 14; rect(g, x + sw + 4, sy, sw - 4, 5, '#2a2218'); rect(g, x + sw + 4, sy + 5, sw - 4, 2, hi(0.12)); }
      fillP(g, [x - 24, y - 8, x + sw * 0.4, y + 4, x + sw * 0.4, y + h - 4, x - 24, y + h + 8], '#3a3226');
      for (s = 0; s < 14; s++) { var ty = y + 2 + s * (h - 4) / 14; seg(g, x - 22, ty - 4 + s * 0.6, x + sw * 0.38, ty + 4 + s * 0.2, 3, '#2a2218'); }
      rect(g, x - 26, y - 12, w + 52, 10, '#5a5248'); rect(g, x - 26, y + h + 2, w + 52, 12, '#6a6258');
    })();
    // 侧墙（两层）
    for (var side = -1; side <= 1; side += 2) {
      var X = side * HW;
      var wallPts = [].concat(P(X, CY, DF), P(X, CY, DN), P(X, FY, DN), P(X, FY, DF));
      K.poly(g, wallPts); texFill(g, q, '#6a2c1c', TX.brick, 0, 0, 1, 1);
      K.poly(g, wallPts); g.fillStyle = K.lin(g, VX, 0, VX + side * 1100, 0, [lo(0.4), lo(0.1)]); g.fill();
      // 一楼的白灰墙裙
      var dd = [].concat(P(X, FY - 120, DF), P(X, FY - 120, DN), P(X, FY, DN), P(X, FY, DF));
      fillP(g, dd, '#8a8678'); K.poly(g, dd); g.fillStyle = K.lin(g, VX, 0, VX + side * 1100, 0, [lo(0.45), lo(0.15)]); g.fill();
      // 牢房门：一楼与二楼
      for (var fl = 0; fl < 2; fl++) {
        var yb = fl ? F2 : FY, yt = yb - 200;
        for (d = 0.42; d < 2.6; d *= 1.26) {
          var d1 = d * 1.1;
          var fr = quad(0, yt - 12, 0, yb, d - 0.012 * d, d1 + 0.012 * d, X);
          fillP(g, fr, '#1a1c1c');
          var dp = quad(0, yt, 0, yb, d, d1, X);
          K.poly(g, dp); texFill(g, q, '#3e5048', TX.ironGV); K.poly(g, dp); g.fillStyle = K.lin(g, VX, 0, VX + side * 900, 0, [lo(0.45), lo(0.05)]); g.fill();
          var dm = (d + d1) / 2, s1 = P(X, yt + 50, dm), s2 = P(X, yt + 150, dm);
          // 窥视孔、送饭口、加强筋
          var pk = P(X, yt + 60, d + (d1 - d) * 0.5); circle(g, pk[0], pk[1], Math.max(1.5, 7 * dm), '#0a0a0a');
          var sl = [].concat(P(X, yt + 120, d + (d1 - d) * 0.2), P(X, yt + 120, d + (d1 - d) * 0.8), P(X, yt + 138, d + (d1 - d) * 0.8), P(X, yt + 138, d + (d1 - d) * 0.2));
          fillP(g, sl, '#1a1e1c');
          for (var bnd = 0; bnd < 2; bnd++) { var by0 = yt + 16 + bnd * 160; var bq = [].concat(P(X, by0, d), P(X, by0, d1), P(X, by0 + 8, d1), P(X, by0 + 8, d)); fillP(g, bq, lo(0.35)); }
          // 番号牌
          var np = [].concat(P(X, yt - 40, d + (d1 - d) * 0.25), P(X, yt - 40, d + (d1 - d) * 0.75), P(X, yt - 18, d + (d1 - d) * 0.75), P(X, yt - 18, d + (d1 - d) * 0.25));
          fillP(g, np, 'rgba(220,214,196,0.85)');
          void s1; void s2;
        }
      }
      // 二楼的铁走廊（贴墙）
      var IN = side * (HW - 130);
      var deck = [].concat(P(X, F2, DF), P(X, F2, DN), P(IN, F2, DN), P(IN, F2, DF));
      var deckB = [].concat(P(IN, F2, DF), P(IN, F2, DN), P(IN, F2 + 22, DN), P(IN, F2 + 22, DF));
      fillP(g, deckB, '#1e2222');
      // 走廊底面（从下面看到的格栅底）
      var under = [].concat(P(X, F2 + 22, DF), P(X, F2 + 22, DN), P(IN, F2 + 22, DN), P(IN, F2 + 22, DF));
      fillP(g, under, '#141616');
      for (d = DF; d < DN; d *= 1.18) { var u0 = P(X, F2 + 22, d), u1 = P(IN, F2 + 22, d); seg(g, u0[0], u0[1], u1[0], u1[1], Math.max(1, 5 * d), '#2a2e2e'); }
      // 支撑托架
      for (d = 0.5; d < DN; d *= 1.3) { var t0 = P(X, F2 + 100, d), t1 = P(IN, F2 + 22, d), t2 = P(X, F2 + 22, d); g.beginPath(); g.moveTo(t0[0], t0[1]); g.lineTo(t1[0], t1[1]); g.lineTo(t2[0], t2[1]); stroke(g, Math.max(1.5, 6 * d), '#1a1c1c'); }
      // 栏杆
      var rt = -190;
      for (d = DF; d < DN; d *= 1.09) { var r0 = P(IN, F2, d), r1 = P(IN, F2 + rt + 100, d); seg(g, r0[0], r0[1], r0[0], r0[1] + (rt) * d, Math.max(1, 3.2 * d), '#1e2222'); void r1; }
      var ra = P(IN, F2 + rt, DF), rb = P(IN, F2 + rt, DN); seg(g, ra[0], ra[1], rb[0], rb[1], 10, '#262a2a');
      var rm = P(IN, F2 + rt / 2, DF), rn = P(IN, F2 + rt / 2, DN); seg(g, rm[0], rm[1], rn[0], rn[1], 5, '#1e2222');
      seg(g, ra[0], ra[1], rb[0], rb[1], 1.5, hi(0.12));
      // 地面与墙的交线
      var fa = P(X, FY, DF), fb = P(X, FY, DN); seg(g, fa[0], fa[1], fb[0], fb[1], 3, lo(0.6));
    }
    // 中间的横向铁桥（锚点 catwalk 0-1920, 120-240）
    (function () {
      var db = 1.12, l = P(-HW, F2, db), r = P(HW, F2, db);
      var th = 26 * db;
      rect(g, 0, l[1], W, th, '#1e2222'); rect(g, 0, l[1], W, 2, hi(0.12));
      rect(g, 0, l[1] + th, W, 6, lo(0.5));
      var top = l[1] - 100 * db;
      rect(g, 0, top, W, 10, '#262a2a'); rect(g, 0, top, W, 1.5, hi(0.18));
      rect(g, 0, top + 52 * db, W, 5, '#1e2222');
      for (var b = 0; b < 64; b++) { var bx = b * 31; rect(g, bx, top, 4, l[1] - top, '#1e2222'); }
      // 吊杆
      seg(g, 300, 0, 300, l[1], 6, '#181a1a'); seg(g, 1620, 0, 1620, l[1], 6, '#181a1a');
      // 桥下的吊灯
      void r;
    })();
    // 铁楼梯（锚点 stairs 560-760, 160-720）：从一楼爬到桥上
    (function () {
      var x0 = 600, y0 = 716, x1 = 720, y1 = 224, n = 18;
      var w = 120;
      // 外侧扶手与斜梁
      g.beginPath(); g.moveTo(x0 - 30, y0); g.lineTo(x1 - 30, y1); stroke(g, 10, '#1a1c1c');
      for (var s = 0; s < n; s++) {
        var t = s / n, sx = lerp(x0, x1, t), sy = lerp(y0, y1, t);
        var tr = [sx - 30, sy, sx - 30 + w, sy - 6, sx - 30 + w, sy + 2, sx - 30, sy + 8];
        fillP(g, tr, '#2a2e2e'); seg(g, sx - 30, sy, sx - 30 + w, sy - 6, 1.2, hi(0.15));
      }
      g.beginPath(); g.moveTo(x0 + w - 30, y0 - 6); g.lineTo(x1 + w - 30, y1 - 6); stroke(g, 10, '#1a1c1c');
      // 扶手
      for (s = 0; s < n; s += 3) { var tx = lerp(x0, x1, s / n) + w - 30, ty = lerp(y0, y1, s / n) - 6; seg(g, tx, ty, tx, ty - 90, 3, '#1e2222'); }
      g.beginPath(); g.moveTo(x0 + w - 30, y0 - 96); g.lineTo(x1 + w - 30, y1 - 96); stroke(g, 5, '#262a2a');
      if (q.light >= 1) K.contact(g, x0 + 30, y0 + 8, 80, 10, 0.5);
    })();
    // 地面（锚点 floor 600-1320, 800-1080）：水泥地 + 中线排水沟 + 湿的反光
    (function () {
      var fl = [].concat(P(-HW, FY, DN), P(-HW, FY, DF), P(HW, FY, DF), P(HW, FY, DN));
      K.poly(g, fl); g.fillStyle = K.lin(g, 0, VY + FY * DF, 0, H, ['#2e2e2c', '#5a5854']); g.fill();
      if (q.tex > 0) { K.poly(g, fl); texFill(g, q, '#4a4844', TX.concrete, 0, 0, 1.4, 0.5, 0.45); }
      for (d = DF; d < DN; d *= 1.16) { var a = P(-HW, FY, d), b = P(HW, FY, d); seg(g, a[0], a[1], b[0], b[1], 1.2, lo(0.35)); }
      var c0 = P(-9, FY, DF), c1 = P(-9, FY, DN), c2 = P(9, FY, DN), c3 = P(9, FY, DF);
      fillP(g, [c0[0], c0[1], c1[0], c1[1], c2[0], c2[1], c3[0], c3[1]], '#1a1a18');
      if (q.model >= 1) for (d = DF; d < DN; d *= 1.06) { var ga = P(-9, FY, d), gb = P(9, FY, d); seg(g, ga[0], ga[1], gb[0], gb[1], Math.max(1, 2.5 * d), '#3a3a36'); }
      if (q.light >= 1) {
        g.save(); g.globalCompositeOperation = 'lighter';
        K.poly(g, fl); g.clip();
        g.fillStyle = K.lin(g, 0, 420, 0, H, ['rgba(160,180,210,0.18)', 'rgba(160,180,210,0)']);
        K.poly(g, [900, 420, 1020, 420, 1180, H, 740, H]); g.fill();
        for (var p = 0; p < M(q, 0, 4, 7); p++) { var px = rnd.range(600, 1300), py = rnd.range(780, 1040); ell(g, px, py, rnd.range(40, 120), rnd.range(6, 14), 'rgba(170,186,210,0.08)'); }
        g.restore();
      }
    })();
    // 吊灯（走廊中线）
    var BL = [];
    for (d = 0.62; d < 1.6; d *= 1.7) for (var sd = -1; sd <= 1; sd += 2) { var bp = P(sd * 300, -10, d); BL.push(bulbLamp(g, q, bp[0], bp[1], { s: d, top: P(sd * 300, F2 + 22, d)[1], lit: true })); }
    // 近处的铁栅门（锚点 gate 0-1920, 0-80）：卷上去的门的下沿
    (function () {
      rect(g, 0, 0, W, 54, '#141616'); rect(g, 0, 40, W, 14, '#202424'); rect(g, 0, 40, W, 2, hi(0.18));
      for (var b = 0; b < 40; b++) { var bx = 24 + b * 48; g.fillStyle = cylGrad(g, bx - 7, 14, '#2a2e2e'); g.fillRect(bx - 7, 0, 14, 82); fillP(g, [bx - 9, 82, bx + 9, 82, bx, 96], '#2a2e2e'); }
      if (q.model >= 1) for (var r = 0; r < 20; r++) circle(g, 48 + r * 96, 47, 4, '#3a3e3e');
      if (q.light >= 1) { g.fillStyle = K.lin(g, 0, 54, 0, 140, [lo(0.4), lo(0)]); g.fillRect(0, 54, W, 86); }
    })();

    lightMap(g, q, '#3a3c48', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(30,34,46,0.2)'], [0.4, 'rgba(40,40,48,0.1)'], [1, 'rgba(40,36,34,0.15)']] },
      { x: 960, y: 300, r: 420, ry: 360, c: '#9aaccc', i: 0.55 },
      { x: 960, y: 520, r: 900, ry: 600, c: '#ffcf96', i: 0.35, fall: 0.3 },
      { x: 600, y: 420, r: 360, ry: 300, c: '#ffcf96', i: 0.25 }, { x: 1320, y: 420, r: 360, ry: 300, c: '#ffcf96', i: 0.25 },
      { x: 960, y: 900, r: 700, ry: 260, c: '#a8b0c0', i: 0.25 }
    ]);
    windowGlow(g, q, WN, 0.22);
    shaft(g, q, [880, 220, 1040, 220, 1260, 1000, 660, 1000], '#b8c8e4', 0.05, 0, 220, 0, 1000);
    for (i = 0; i < BL.length; i++) bulbGlow(g, q, BL[i], 0.55);
    if (q.light >= 2) K.motes(g, K.rng(6391), 30, 600, 150, 720, 700, '#e8eef8', 0.2);
    finish(g, q, { vig: 0.55 });
  }
  DM.HDBG.def('cellblock', {
    draw: function (g, q) { drawCellblock(g, q); },
    lights: [LT(960, 300, 300, '#a8b8d8', 0.45, 0, 'window'), LT(960, 330, 160, '#ffcf96', 0.4, 0.05, 'lamp')],
    key: { x: 0, color: '#c8d4e8', amb: '#2c2e3a', rim: 0.55 },
    outdoor: false
  });

  /* ================================================================
   * 客房（改装的牢房）cell
   * ================================================================ */
  function drawCell(g, q) {
    setKey(0.25);
    var i, R = Room(880, 440, 740, 1300), rnd = K.rng(6401);
    // 墙：上半白灰，下半灰绿油漆墙裙
    rect(g, 0, 0, W, 60, '#2a2622'); g.fillStyle = K.lin(g, 0, 0, 0, 60, [lo(0.5), lo(0.2)]); g.fillRect(0, 0, W, 60);
    backWall(g, q, R, { upper: 'plaster', top: 60, dado: 500, peel: 0, dadoNoPeel: true, seed: 6402, dadoCol: '#6a7a6a', dadoT: TX.plasterG, dadoLine: '#3a4a3a' });
    tileFloor(g, q, R, { tile: 100, col: ['#5a524a', '#4a443e'], seed: 6403, mortar: '#2a2622' });
    floorAO(g, q, R, 0.45);
    // 高窗（锚点 800-1120, 120-280）
    var WN = archWindow(g, q, 816, 130, 288, 140, { seed: 6404, kind: 'wing', arch: 0, cols: 2, rows: 1, nbars: 6, horizon: 0.75, reveal: 20 });
    // 「正」字刻痕（锚点 560-760, 280-480）
    (function () {
      var x0 = 572, y0 = 296, n = 23;
      function scratch(ax, ay, bx, by) { seg(g, ax + 1, ay + 1, bx + 1, by + 1, 2, hi(0.25)); seg(g, ax, ay, bx, by, 2.2, 'rgba(50,40,30,0.7)'); }
      for (var k = 0; k < n; k++) {
        var col = k % 6, row = Math.floor(k / 6), cx = x0 + col * 32 + rnd.range(-2, 2), cy = y0 + row * 46 + rnd.range(-2, 2), s = 13;
        var strokes = k === n - 1 ? 3 : 5;
        if (strokes > 0) scratch(cx - s * 0.6, cy - s, cx + s * 0.6, cy - s);
        if (strokes > 1) scratch(cx, cy - s, cx, cy + s);
        if (strokes > 2) scratch(cx, cy - 1, cx + s * 0.5, cy - 1);
        if (strokes > 3) scratch(cx - s * 0.4, cy - 2, cx - s * 0.4, cy + s);
        if (strokes > 4) scratch(cx - s * 0.7, cy + s, cx + s * 0.7, cy + s);
      }
      if (q.model >= 1) K.text(g, '1994', x0 + 120, y0 + 172, 14, 'rgba(50,40,30,0.55)', { font: 'Georgia,serif' });
    })();
    // 门（锚点 door 40-240, 200-880）：左侧墙上的铁门，正面略带透视
    (function () {
      var x = 52, y = 210, w = 180, h = 660;
      ironDoor(g, q, x, y, w, h, { col: '#4a5a52', seed: 6405, peep: true, slot: true });
      // 内侧新装的黄铜门闩（锚点 208-264, 480-520）
      var ly = 492;
      rect(g, x + w - 24, ly - 14, 22, 36, '#6a5020');
      g.fillStyle = metalGrad(g, 0, ly - 14, 0, ly + 22, '#d8b458'); g.fillRect(x + w - 22, ly - 12, 18, 32);
      g.fillStyle = metalGrad(g, 0, ly - 4, 0, ly + 10, '#e8c468'); g.fillRect(x + w - 4, ly - 2, 56, 12);
      rect(g, x + w + 26, ly - 26, 24, 50, '#b8943e'); rect(g, x + w + 28, ly - 24, 20, 46, '#8a6a2a');
      circle(g, x + w + 14, ly - 8, 5, '#e8c468'); rect(g, x + w + 12, ly - 14, 4, 10, '#d8b458');
      for (var sc = 0; sc < 4; sc++) circle(g, (sc < 2 ? x + w - 13 : x + w + 38), ly - 8 + (sc % 2) * 26, 2, '#4a3a1a');
      seg(g, x + w - 2, ly, x + w + 48, ly, 1, hi(0.6));
    })();
    // 床（锚点 bed 320-1120, 600-880）：铁架单人床、灰毯、枕头
    (function () {
      var x = 330, y = 640, w = 780, h = 72, k = 0.88;
      // 床头铁架
      rect(g, x + 6, 540, 10, 180, '#2a2e2e'); rect(g, x + w - 16, 560, 10, 160, '#2a2e2e');
      g.beginPath(); g.moveTo(x + 11, 548); g.lineTo(x + 11, 560); stroke(g, 1, '#2a2e2e');
      rect(g, x + 6, 548, 120, 8, '#2a2e2e');
      for (var b = 0; b < 5; b++) rect(g, x + 26 + b * 22, 556, 4, 84, '#2a2e2e');
      // 床垫 + 毯
      var bp = boxGeo(R, x, y, w, h, k);
      K.poly(g, bp.top); texFill(g, q, '#3a4658', TX.blanket);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#2e3a4a', TX.blanket); g.fillStyle = K.lin(g, 0, y, 0, y + h, [hi(0.05), lo(0.35)]); g.fillRect(x, y, w, h);
      // 床单的白边
      fillP(g, [x + 200, y, x + 240, y, bp.tl[0] + 240 * k, bp.tl[1], bp.tl[0] + 200 * k, bp.tl[1]], '#d8d2c2');
      // 毯子的褶
      if (q.model >= 1) for (var f = 0; f < 5; f++) { var fx = x + 300 + f * 90; g.beginPath(); g.moveTo(fx, y + 4); g.quadraticCurveTo(fx + 30, y + 40, fx + 10, y + h - 4); stroke(g, 3, lo(0.25)); }
      // 床下
      rect(g, x + 10, y + h, w - 20, 120, '#120e0c');
      rect(g, x, y + h, 12, 140, '#2a2e2e'); rect(g, x + w - 12, y + h, 12, 140, '#2a2e2e');
      if (q.light >= 1) K.contact(g, x + w / 2, y + h + 140, w * 0.55, 16, 0.6);
      // 枕头（锚点 360-560, 600-680）
      g.fillStyle = K.lin(g, 0, 600, 0, 672, ['#f0ece0', '#bab4a4']);
      g.beginPath(); g.moveTo(376, 650); g.quadraticCurveTo(370, 606, 420, 606); g.lineTo(510, 604); g.quadraticCurveTo(556, 606, 548, 648); g.quadraticCurveTo(540, 672, 470, 670); g.lineTo(410, 672); g.quadraticCurveTo(378, 672, 376, 650); g.closePath(); g.fill();
      if (q.model >= 1) { g.beginPath(); g.moveTo(420, 624); g.quadraticCurveTo(460, 636, 500, 622); stroke(g, 2, 'rgba(120,110,90,0.35)'); }
    })();
    // 书桌 + 台灯（锚点 desk 1200-1600, 560-760；lamp 1320-1424, 440-560）
    (function () {
      var x = 1210, y = 586, w = 380, h = 30;
      if (q.light >= 1) K.contact(g, x + w / 2, 870, w * 0.55, 18, 0.55);
      var b = box(g, q, R, x, y, w, h, 0.9, { col: '#5a3a1e', t: TX.woodMH });
      for (var l = 0; l < 2; l++) { var lx = l ? x + w - 34 : x + 10; g.fillStyle = cylGrad(g, lx, 24, '#3a2210'); g.fillRect(lx, y + h, 24, 870 - y - h); }
      rect(g, x + 30, y + h, w - 60, 46, '#3a2210'); groove(g, x + 40, y + h + 6, w - 80, 34, 3, 0.4); rect(g, x + w / 2 - 14, y + h + 20, 28, 5, '#b8963e');
      // 桌上：本子、钢笔、杯
      fillP(g, [1236, 594, 1306, 594, 1312, 610, 1230, 610], '#d8d0bc');
      ell(g, 1520, 600, 16, 5, 'rgba(0,0,0,0.3)'); g.fillStyle = cylGrad(g, 1504, 32, '#e8e4d8'); g.fillRect(1504, 566, 32, 34); ell(g, 1520, 566, 16, 5, '#2a3a5a');
      void b;
      // 台灯（铁皮斗笠罩、弯颈）
      var cx = 1372, by = 592;
      ell(g, cx, by, 30, 7, '#1a1a1a'); ell(g, cx, by - 3, 26, 6, '#3a3a38');
      g.beginPath(); g.moveTo(cx, by - 4); g.lineTo(cx - 6, by - 80); g.quadraticCurveTo(cx - 4, by - 116, cx + 26, by - 118); stroke(g, 5, '#2a2a28');
      g.save(); g.translate(cx + 30, by - 112); g.rotate(0.35);
      g.beginPath(); g.moveTo(-12, -14); g.lineTo(12, -14); g.lineTo(34, 18); g.lineTo(-34, 18); g.closePath(); g.fillStyle = K.lin(g, 0, -14, 0, 18, ['#4a6a5a', '#2a4a3a']); g.fill();
      ell(g, 0, 18, 34, 6, '#f8f0d0'); g.restore();
      drawCell.LMP = { x: cx + 26, y: by - 86 };
    })();
    // 洗手池（锚点 1680-1880, 520-720）
    (function () {
      var x = 1690, y = 560, w = 180;
      wallShadow(g, q, x, 380, w, 120, 0.3);
      // 镜子
      rect(g, x + 30, 380, 120, 110, '#8a8e8a'); g.fillStyle = K.lin(g, x + 34, 384, x + 146, 486, ['#a8b4b8', '#5a6468', '#8a9498']); g.fillRect(x + 34, 384, 112, 102);
      if (q.model >= 1) { g.save(); blobPath(g, x + 60, 470, 26, 12, K.rng(6410), 10, 0.5); g.fillStyle = 'rgba(40,30,20,0.4)'; g.fill(); g.restore(); }
      // 洗手池
      g.fillStyle = K.lin(g, 0, y, 0, y + 70, ['#e8e8e0', '#a8a8a0']);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - 10, y + 40); g.quadraticCurveTo(x + w / 2, y + 90, x + 10, y + 40); g.closePath(); g.fill();
      ell(g, x + w / 2, y + 4, w / 2 - 6, 10, '#7a7e7a'); ell(g, x + w / 2, y + 6, 10, 3, '#2a2a2a');
      rect(g, x, y - 2, w, 4, '#f0f0e8');
      g.fillStyle = cylGrad(g, x + w / 2 - 4, 8, '#c8ccd0'); g.fillRect(x + w / 2 - 4, y - 40, 8, 38); rect(g, x + w / 2 - 4, y - 42, 26, 8, '#b8bcc0'); rect(g, x + w / 2 - 14, y - 48, 28, 8, '#a8acb0');
      // 下水管
      pipeV(g, q, x + w / 2, y + 60, 740, 14, '#6a6e72');
      // 毛巾
      rect(g, x + w + 4, y - 10, 8, 4, '#3a3a38'); fillP(g, [x + w - 4, y - 6, x + w + 22, y - 6, x + w + 26, y + 80, x + w - 2, y + 84], '#c8d4dc');
    })();
    var B1 = bulbLamp(g, q, 880, 160, { s: 1, top: 60, lit: false });

    lightMap(g, q, '#3c3c48', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(30,34,46,0.15)'], [1, 'rgba(40,34,30,0.12)']] },
      { x: 960, y: 200, r: 420, ry: 280, c: '#9aaccc', i: 0.4 },
      { x: 1390, y: 600, r: 560, ry: 360, c: '#ffcf96', i: 0.65, fall: 0.3 },
      { x: 720, y: 700, r: 600, ry: 260, c: '#c8b8a0', i: 0.22 }
    ]);
    windowGlow(g, q, WN, 0.18);
    shaft(g, q, [820, 270, 1100, 270, 1100, 860, 560, 860], '#b8c8e4', 0.05, 0, 270, 0, 860);
    var LM = drawCell.LMP;
    K.glow(g, LM.x, LM.y, 30, '#fff2c8', 0.55); if (q.light >= 1) haze(g, q, LM.x, LM.y + 40, 260, '#ffc070', 0.14);
    void B1;
    if (q.light >= 2) K.motes(g, K.rng(6491), 20, 800, 200, 500, 500, '#e8eef8', 0.2);
    finish(g, q, { vig: 0.52 });
  }
  DM.HDBG.def('cell', {
    draw: function (g, q) { drawCell(g, q); },
    lights: [LT(1398, 510, 200, '#ffcf96', 0.55, 0.02, 'lamp'), LT(960, 200, 260, '#a8b8d8', 0.3, 0, 'window')],
    key: { x: 0.35, color: '#ffd6a8', amb: '#2c2c3a', rim: 0.5 },
    outdoor: false
  });

  /* ================================================================
   * 独居房 solitary（死刑囚房）
   * ================================================================ */
  function drawSolitary(g, q) {
    setKey(0);
    var i, R = Room(900, 450, 700, 1100), rnd = K.rng(6501);
    // 侧墙（左右都看得到，房间很窄）
    var lw = [0, 0, 260, 120, 260, R.base, 0, H], rw = [W, 0, 1500, 120, 1500, R.base, W, H];
    rect(g, 0, 0, W, 120, '#2a2826');
    fillP(g, [0, 0, W, 0, 1500, 120, 260, 120], '#1e1c1a');
    // 后墙
    texRect(g, q, 260, 120, 1240, R.base - 120, '#8a8a7e', TX.plaster);
    g.fillStyle = K.lin(g, 0, 120, 0, R.base, [lo(0.35), lo(0.15)]); g.fillRect(260, 120, 1240, R.base - 120);
    weather(g, q, 260, 120, 1240, R.base - 120, { seed: 6502, wet: 0.2 });
    rect(g, 260, R.base - 70, 1240, 70, '#4a4a44');
    K.poly(g, lw); texFill(g, q, '#7a7a70', TX.plaster); K.poly(g, lw); g.fillStyle = lo(0.45); g.fill();
    K.poly(g, rw); texFill(g, q, '#7a7a70', TX.plaster); K.poly(g, rw); g.fillStyle = lo(0.3); g.fill();
    fillP(g, [0, R.base + (H - R.base) * 0.5, 260, R.base - 70, 260, R.base, 0, H], 'rgba(60,60,54,0.6)');
    // 地面（水泥 + 一小块榻榻米）
    var fl = [260, R.base, 1500, R.base, W, H, 0, H];
    K.poly(g, fl); texFill(g, q, '#4a4844', TX.concrete); K.poly(g, fl); g.fillStyle = K.lin(g, 0, R.base, 0, H, [lo(0.4), lo(0.1)]); g.fill();
    (function () {
      var a = R.fp(300, 1.02), b = R.fp(1140, 1.02), c = R.fp(1140, 1.6), d = R.fp(300, 1.6);
      var pts = [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]];
      K.poly(g, pts); texFill(g, q, '#8a8256', TX.tatami); K.poly(g, pts); g.fillStyle = lo(0.25); g.fill();
      K.poly(g, pts); stroke(g, 6, '#1e2a1e');
    })();
    // 墙上的刮痕、污渍
    if (q.model >= 1) { for (i = 0; i < 6; i++) { var sx = rnd.range(320, 1440), sy = rnd.range(300, 600); seg(g, sx, sy, sx + rnd.range(-20, 20), sy + rnd.range(20, 60), 1.5, 'rgba(40,30,20,0.4)'); } }
    // 一线高窗（锚点 800-1200, 160-216）
    var WN = { x: 812, y: 168, w: 376, h: 40 };
    rect(g, WN.x - 10, WN.y - 10, WN.w + 20, WN.h + 20, '#2a2826');
    stormView(g, q, WN.x, WN.y, WN.w, WN.h, { kind: 'trees', seed: 6503, horizon: 0.9 });
    for (i = 1; i < 10; i++) rect(g, WN.x + WN.w * i / 10 - 3, WN.y, 6, WN.h, '#1a1c1c');
    rect(g, WN.x - 14, WN.y + WN.h + 10, WN.w + 28, 8, '#5a5a54');
    // 天花板上的长明灯（锚点 880-1000, 24-104）：铁丝笼罩
    (function () {
      var cx = 940, cy = 64;
      rect(g, cx - 40, 20, 80, 12, '#3a3a36');
      g.fillStyle = K.rad(g, cx - 6, cy, 2, 30, ['#ffffff', '#fff0c0', '#d8a050']); ell(g, cx, cy + 4, 20, 26, g.fillStyle);
      for (var c = 0; c < 7; c++) { var t = c / 6; g.beginPath(); g.moveTo(cx - 34 + t * 68, 32); g.quadraticCurveTo(cx - 40 + t * 80, cy + 30, cx, cy + 40); stroke(g, 2.2, '#1a1a1a'); }
      for (var r = 0; r < 3; r++) { g.beginPath(); K.ellipse(g, cx, 42 + r * 16, 34 - r * 6, 6 - r); stroke(g, 2, '#1a1a1a'); }
    })();
    // 便器（锚点 80-240, 680-840）：搪瓷蹲便 + 木盖
    (function () {
      var cx = 160, cy = 790;
      ell(g, cx, cy + 6, 80, 26, lo(0.4));
      g.fillStyle = K.lin(g, 0, cy - 30, 0, cy + 30, ['#e8e4d8', '#a8a49a']); K.ellipse(g, cx, cy, 72, 24); g.fill();
      ell(g, cx, cy - 2, 52, 15, '#5a5a52'); ell(g, cx + 6, cy, 30, 8, '#1a1a18');
      g.beginPath(); g.rect(cx - 60, cy - 60, 120, 18); texFill(g, q, '#5a3a1e', TX.woodMH); rect(g, cx - 60, cy - 60, 120, 2, hi(0.25));
      fillP(g, [cx - 60, cy - 42, cx + 60, cy - 42, cx + 68, cy - 30, cx - 68, cy - 30], '#3a2210');
      pipeV(g, q, 120, 400, cy - 60, 12, '#4a4e4e');
    })();
    // 矮桌（锚点 600-920, 520-640）
    (function () {
      var x = 610, y = 566, w = 300, h = 22;
      if (q.light >= 1) K.contact(g, x + w / 2, 650, w * 0.55, 14, 0.6);
      box(g, q, R, x, y, w, h, 0.85, { col: '#4a3018', t: TX.woodMH });
      for (var l = 0; l < 2; l++) { var lx = l ? x + w - 26 : x + 8; g.fillStyle = cylGrad(g, lx, 18, '#2a1a0c'); g.fillRect(lx, y + h, 18, 650 - y - h); }
      // 桌上：一本旧经书、一只茶碗
      fillP(g, [650, y - 2, 750, y - 2, 756, y - 18, 656, y - 18], '#2a2218'); rect(g, 650, y - 4, 100, 4, '#d8ccac');
      ell(g, 840, y - 2, 22, 6, '#3a3a38'); g.fillStyle = K.lin(g, 0, y - 26, 0, y, ['#8a7a5a', '#4a3a2a']); g.beginPath(); g.moveTo(818, y - 26); g.quadraticCurveTo(820, y, 840, y); g.quadraticCurveTo(860, y, 862, y - 26); g.closePath(); g.fill(); ell(g, 840, y - 26, 22, 5, '#2a2018');
    })();
    // 被褥（锚点 320-1120, 680-880）：叠好的薄被 + 铺开的褥子
    (function () {
      var x = 340, y = 720, w = 760, h = 110;
      fillP(g, [x + 20, y, x + w - 20, y, x + w + 20, y + h, x - 20, y + h], '#8a8a80');
      K.poly(g, [x + 20, y, x + w - 20, y, x + w + 20, y + h, x - 20, y + h]); texFill(g, q, '#8a8a80', TX.linen, 0, 0, 1, 1, 0.6);
      K.poly(g, [x + 20, y, x + w - 20, y, x + w + 20, y + h, x - 20, y + h]); g.fillStyle = K.lin(g, 0, y, 0, y + h, [lo(0.1), lo(0.3)]); g.fill();
      rect(g, x - 20, y + h, w + 40, 12, '#4a4a44');
      // 叠起的被子
      var fx = x + 40, fy = y - 40;
      g.beginPath(); g.rect(fx, fy, 260, 70); texFill(g, q, '#3a4658', TX.blanket); g.fillStyle = K.lin(g, 0, fy, 0, fy + 70, [hi(0.08), lo(0.3)]); g.fillRect(fx, fy, 260, 70);
      for (var f = 0; f < 3; f++) rect(g, fx, fy + 22 + f * 16, 260, 2, lo(0.3));
      fillP(g, [fx, fy, fx + 260, fy, fx + 250, fy - 18, fx + 10, fy - 18], '#4a5668');
      if (q.light >= 1) K.contact(g, x + w / 2, y + h + 12, w * 0.6, 14, 0.5);
    })();
    // 厚铁门（锚点 1520-1800, 160-880）：右侧墙上，透视
    (function () {
      var x0 = 1540, x1 = 1790, yt0 = 196, yt1 = 150, yb0 = 808, yb1 = 890;
      var dq = [x0, yt0, x1, yt1, x1, yb1, x0, yb0];
      fillP(g, [x0 - 14, yt0 - 14, x1 + 16, yt1 - 18, x1 + 16, yb1 + 4, x0 - 14, yb0 + 2], '#141616');
      K.poly(g, dq); texFill(g, q, '#4e625a', TX.ironGV); K.poly(g, dq); g.fillStyle = K.rgba('#4e625a', 0.45); g.fill(); K.poly(g, dq); g.fillStyle = K.lin(g, x0, 0, x1, 0, [lo(0.25), hi(0.04)]); g.fill();
      for (var b = 0; b < 4; b++) { var t = 0.1 + b * 0.27; var ya = lerp(yt0, yb0, t), yb = lerp(yt1, yb1, t); fillP(g, [x0, ya, x1, yb, x1, yb + 16, x0, ya + 14], '#2a3430'); seg(g, x0, ya, x1, yb, 1.5, hi(0.12)); if (q.model >= 1) for (var r = 0; r < 6; r++) { var rx = lerp(x0 + 12, x1 - 12, r / 5); circle(g, rx, lerp(ya, yb, (rx - x0) / (x1 - x0)) + 7, 3, '#1a2220'); } }
      // 窥视孔（锚点 1640-1696, 360-400）
      var pcx = 1668, pcy = 380;
      ell(g, pcx, pcy, 22, 24, '#1a1e1c'); ell(g, pcx, pcy, 12, 13, '#060606');
      g.fillStyle = K.rad(g, pcx, pcy, 1, 12, ['rgba(255,220,150,0.5)', 'rgba(255,220,150,0)']); ell(g, pcx, pcy, 12, 13, g.fillStyle);
      rect(g, pcx - 6, pcy - 44, 12, 22, '#2a3430');
      // 内侧没有把手，只有门缝透进来的光
      seg(g, x0 - 2, yt0, x0 - 2, yb0, 2, 'rgba(255,220,150,0.25)');
      if (q.light >= 1) K.ao(g, x0, yt1, x1 - x0, yb1 - yt1, 18, 0.35, 'tlr');
    })();

    lightMap(g, q, '#3a3a44', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(30,30,40,0.2)'], [1, 'rgba(30,26,24,0.15)']] },
      { x: 940, y: 90, r: 900, ry: 760, c: '#ffd8a0', i: 0.5, fall: 0.25 },
      { x: 1000, y: 200, r: 300, ry: 120, c: '#9aaccc', i: 0.3 }
    ]);
    windowGlow(g, q, WN, 0.2);
    K.glow(g, 940, 68, 40, '#fff2c8', 0.6); if (q.light >= 1) { K.glow(g, 940, 68, 180, '#ffc878', 0.2); }
    finish(g, q, { vig: 0.55 });
  }
  DM.HDBG.def('solitary', {
    draw: function (g, q) { drawSolitary(g, q); },
    lights: [LT(940, 70, 260, '#ffd8a0', 0.5, 0.01, 'lamp')],
    key: { x: 0, color: '#ffd8a8', amb: '#26262e', rim: 0.45 },
    outdoor: false
  });

  /* ================================================================
   * 木工场 workshop
   * ================================================================ */
  function drawWorkshop(g, q) {
    setKey(0.35);
    var i, R = Room(960, 430, 720, 1400), rnd = K.rng(6601);
    ceilBeams(g, q, 70);
    backWall(g, q, R, { top: 70, dado: 0, seed: 6602, wet: 0.15 });
    plankFloor(g, q, R, { pw: 90, seed: 6603, far: '#2a1a10', near: '#5a3e24' });
    floorAO(g, q, R, 0.45);
    // 窗（锚点 1440-1840, 120-360）
    var WN = archWindow(g, q, 1450, 130, 380, 220, { seed: 6604, kind: 'trees', arch: 60, cols: 3, rows: 2, nbars: 5, horizon: 0.75 });
    // 工具架（锚点 160-800, 160-520）：洞洞板上每件工具下面都画着白色轮廓
    (function () {
      var x = 170, y = 170, w = 620, h = 340;
      wallShadow(g, q, x, y, w, h, 0.45);
      g.beginPath(); g.rect(x - 12, y - 12, w + 24, h + 24); texFill(g, q, '#3a2210', TX.woodDH); bevel(g, x - 12, y - 12, w + 24, h + 24, 4, 0.2, 0.45);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#8a6a42', TX.woodLV); g.fillStyle = lo(0.12); g.fillRect(x, y, w, h);
      if (q.model >= 1) for (var py = y + 14; py < y + h; py += 24) for (var px = x + 14; px < x + w; px += 24) circle(g, px, py, 2.2, 'rgba(40,24,10,0.55)');
      K.text(g, '工 具', x + 40, y + 20, 16, '#2a1a0a', { weight: 'bold' });
      function outline(fn) { g.save(); g.strokeStyle = 'rgba(245,240,225,0.85)'; g.lineWidth = 3; g.setLineDash ? g.setLineDash([]) : 0; fn(); g.restore(); }
      function chisel(cx, top, len, bw, empty) {
        outline(function () { g.strokeRect(cx - bw / 2 - 4, top - 4, bw + 8, len + 8); });
        if (empty) return;
        g.fillStyle = cylGrad(g, cx - 9, 18, '#7a4a22'); K.rr(g, cx - 9, top, 18, len * 0.45, 6); g.fill();
        rect(g, cx - 10, top + len * 0.45, 20, 6, '#8a8e92');
        g.fillStyle = metalGrad(g, cx - bw / 2, 0, cx + bw / 2, 0, '#9a9ea2'); g.fillRect(cx - bw / 2, top + len * 0.45 + 6, bw, len * 0.55 - 6);
      }
      // 凿子一排
      var cs = [[250, 22], [290, 16], [326, 12], [360, 8]];
      for (var c = 0; c < cs.length; c++) chisel(cs[c][0], y + 60, 150, cs[c][1], false);
      // 锥子：一把在、一把空位（空位锚点 600-656, 240-400）
      function awl(cx, top, empty) {
        outline(function () { K.rr(g, cx - 14, top - 4, 28, 70, 10); g.stroke(); g.beginPath(); g.moveTo(cx - 5, top + 68); g.lineTo(cx, top + 150); g.lineTo(cx + 5, top + 68); g.stroke(); });
        if (empty) { if (q.model >= 1) { g.fillStyle = 'rgba(30,18,8,0.18)'; K.rr(g, cx - 10, top, 20, 62, 8); g.fill(); } return; }
        g.fillStyle = K.rad(g, cx - 4, top + 20, 2, 20, ['#c89a5a', '#8a5a2a', '#4a2a10']); K.rr(g, cx - 10, top, 20, 62, 8); g.fill();
        rect(g, cx - 6, top + 62, 12, 6, '#8a8e92'); fillP(g, [cx - 3, top + 68, cx + 3, top + 68, cx, top + 146], '#b8bcc0');
      }
      awl(560, y + 72, false); awl(628, y + 72, true);
      // 空位上的小标签
      rect(g, 610, y + 236, 36, 14, '#f0ece0'); K.text(g, '錐②', 628, y + 243, 10, '#2a1a0a', { weight: 'bold' });
      rect(g, 542, y + 236, 36, 14, '#f0ece0'); K.text(g, '錐①', 560, y + 243, 10, '#2a1a0a', { weight: 'bold' });
      // 刨子
      (function () {
        var px = 420, py = y + 260;
        outline(function () { g.strokeRect(px - 4, py - 4, 168, 52); });
        g.beginPath(); g.rect(px, py, 160, 44); texFill(g, q, '#b88c5a', TX.woodL); bevel(g, px, py, 160, 44, 3, 0.25, 0.4);
        fillP(g, [px + 64, py + 4, px + 86, py + 4, px + 96, py + 40, px + 72, py + 40], '#2a1a0a'); rect(g, px + 70, py + 10, 14, 26, '#a8acb0');
      })();
      // 锯子
      (function () {
        var sx = 700, sy = y + 40;
        outline(function () { g.beginPath(); g.moveTo(sx - 30, sy - 4); g.lineTo(sx + 30, sy - 4); g.lineTo(sx + 30, sy + 60); g.lineTo(sx + 18, sy + 280); g.lineTo(sx - 18, sy + 280); g.lineTo(sx - 30, sy + 60); g.closePath(); g.stroke(); });
        g.fillStyle = K.lin(g, 0, sy, 0, sy + 60, ['#8a5a2a', '#5a3414']); K.rr(g, sx - 26, sy, 52, 60, 10); g.fill(); rect(g, sx - 14, sy + 16, 28, 18, '#3a2210');
        g.fillStyle = metalGrad(g, sx - 20, 0, sx + 20, 0, '#a8acb0'); g.beginPath(); g.moveTo(sx - 22, sy + 60); g.lineTo(sx + 22, sy + 60); g.lineTo(sx + 14, sy + 276); g.lineTo(sx - 14, sy + 276); g.closePath(); g.fill();
        if (q.model >= 1) for (var t = 0; t < 30; t++) fillP(g, [sx + 14 + (22 - 14) * (1 - t / 30), sy + 60 + t * 7, sx + 14 + (22 - 14) * (1 - t / 30) + 4, sy + 63 + t * 7, sx + 14 + (22 - 14) * (1 - t / 30), sy + 66 + t * 7], '#6a6e72');
      })();
      // 锤子与木槌
      chisel(230, y + 240, 80, 34, true);
      g.fillStyle = cylGrad(g, 224, 12, '#8a5a2a'); g.fillRect(224, y + 250, 12, 66); rect(g, 206, y + 236, 48, 20, '#3a3c3e');
      chisel(310, y + 236, 90, 40, false);
    })();
    // 工具借用簿（锚点 840-1000, 280-440）：挂在钉子上
    (function () {
      var x = 852, y = 300, w = 136, h = 130;
      circle(g, x + w / 2, 286, 4, '#2a2a2a'); seg(g, x + w / 2, 286, x + 20, y + 4, 1.5, '#d8ccac'); seg(g, x + w / 2, 286, x + w - 20, y + 4, 1.5, '#d8ccac');
      wallShadow(g, q, x, y, w, h, 0.4);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#7a6a4a', TX.khaki); rect(g, x, y, w, 4, hi(0.2));
      rect(g, x + 14, y + 14, w - 28, 30, '#e8e0c8'); K.text(g, '工具借用簿', x + w / 2, y + 29, 14, '#1a1a1a', { weight: 'bold' });
      for (var l = 0; l < 4; l++) rect(g, x + 14, y + 58 + l * 16, w - 28, 1.5, 'rgba(30,20,10,0.4)');
      for (var b = 0; b < 3; b++) rect(g, x + 4, y + 20 + b * 40, 6, 14, '#2a2a2a');
      // 拴着绳子的铅笔
      seg(g, x + w - 6, y + 20, x + w + 10, y + 120, 1, '#d8ccac');
      g.save(); g.translate(x + w + 12, y + 120); g.rotate(0.15); rect(g, -3, 0, 6, 60, '#c8a040'); fillP(g, [-3, 60, 3, 60, 0, 72], '#e8d0a0'); g.restore();
    })();
    // 泛黄的「优秀作品」照片：正是那座杜鹃钟（锚点 1120-1360, 160-344）
    (function () {
      var x = 1130, y = 170, w = 220, h = 166;
      wallShadow(g, q, x, y, w, h, 0.4);
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(0.02);
      rect(g, -w / 2, -h / 2, w, h, '#e8dcb8');
      var ix = -w / 2 + 10, iy = -h / 2 + 10, iw = w - 20, ih = h - 40;
      g.fillStyle = K.lin(g, 0, iy, 0, iy + ih, ['#a89870', '#6a5a3a']); g.fillRect(ix, iy, iw, ih);
      // 照片里的布谷鸟钟（缩小的屋形）
      var cx = 0, cy = iy + ih * 0.52;
      fillP(g, [cx - 46, cy - 18, cx, cy - 58, cx + 46, cy - 18], '#3a2414');
      rect(g, cx - 38, cy - 20, 76, 58, '#4a2c18'); circle(g, cx, cy + 8, 20, '#d8ccac'); seg(g, cx, cy + 8, cx, cy - 4, 2, '#1a1a1a'); seg(g, cx, cy + 8, cx + 10, cy + 10, 2, '#1a1a1a');
      rect(g, cx - 8, cy - 40, 16, 14, '#1a0e06');
      seg(g, cx - 10, cy + 38, cx - 10, cy + 56, 1.5, '#2a1a0a'); seg(g, cx + 10, cy + 38, cx + 10, cy + 60, 1.5, '#2a1a0a'); circle(g, cx, cy + 50, 6, '#c8a050');
      // 照片边上站着的人（只露出半个身子）
      rect(g, ix + iw - 40, iy + 30, 34, ih - 30, '#3a3428'); ell(g, ix + iw - 23, iy + 24, 12, 14, '#5a5040');
      g.fillStyle = 'rgba(180,140,60,0.25)'; g.fillRect(ix, iy, iw, ih);
      K.text(g, '優秀作品　平成十四年', 0, h / 2 - 15, 12, '#3a2a1a');
      circle(g, 0, -h / 2 + 4, 5, '#c83a2a');
      g.restore();
    })();
    // 木箱（锚点 1520-1880, 600-880）：做到一半的箱子与木料
    (function () {
      var bx = [[1530, 720, 200, 150, '#a8804e'], [1700, 760, 170, 110, '#9a7444'], [1560, 600, 150, 120, '#b88c5a']];
      for (var k = 0; k < bx.length; k++) {
        var B = bx[k];
        box(g, q, R, B[0], B[1], B[2], B[3], 0.9, { col: B[4], t: TX.woodL });
        for (var p = 1; p < 3; p++) rect(g, B[0], B[1] + B[3] * p / 3, B[2], 2, lo(0.35));
        if (q.model >= 1) for (var n = 0; n < 4; n++) circle(g, B[0] + 10 + (n % 2) * (B[2] - 20), B[1] + 10 + Math.floor(n / 2) * (B[3] - 20), 2.4, '#3a3a3a');
        if (q.light >= 1) K.contact(g, B[0] + B[2] / 2, B[1] + B[3], B[2] * 0.6, 10, 0.5);
      }
      // 靠在墙上的木板
      for (var pl = 0; pl < 4; pl++) { g.save(); g.translate(1870 + pl * 12, 860); g.rotate(-0.12 - pl * 0.02); g.beginPath(); g.rect(-14, -380, 28, 380); texFill(g, q, '#b88c5a', TX.woodLV); bevel(g, -14, -380, 28, 380, 2, 0.2, 0.4); g.restore(); }
    })();
    // 木工台（锚点 320-1520, 600-800）
    var T0 = 610, T1 = 660, tx0 = 340, tx1 = 1500, nX0 = 300, nX1 = 1540;
    if (q.light >= 1) K.contact(g, 920, 880, 700, 30, 0.6);
    for (i = 0; i < 3; i++) { var lx = [nX0 + 20, 900, nX1 - 64][i]; g.beginPath(); g.rect(lx, T1 + 40, 44, 880 - T1 - 40); texFill(g, q, '#4a2c16', TX.woodM); g.fillStyle = K.lin(g, lx, 0, lx + 44, 0, [hi(0.06), lo(0.35)]); g.fillRect(lx, T1 + 40, 44, 880 - T1 - 40); }
    rect(g, nX0 + 40, 820, nX1 - nX0 - 80, 20, '#2a180a');
    // 台下的木料堆
    for (i = 0; i < 6; i++) { rect(g, nX0 + 80, 790 - i * 14, 500, 12, i % 2 ? '#8a6a3a' : '#a07c48'); rect(g, nX0 + 80, 790 - i * 14, 500, 2, hi(0.2)); }
    var top = [tx0, T0, tx1, T0, nX1, T1, nX0, T1];
    K.poly(g, top); texFill(g, q, '#9a7444', TX.woodL, 0, 0, 1.4, 0.5);
    K.poly(g, top); g.fillStyle = K.lin(g, 0, T0, 0, T1, [lo(0.12), hi(0.06)]); g.fill();
    // 台面的刀痕与墨线
    if (q.model >= 1) for (i = 0; i < 12; i++) { var mx = rnd.range(400, 1400), my = rnd.range(T0 + 6, T1 - 6); seg(g, mx, my, mx + rnd.range(20, 60), my + rnd.range(-3, 3), 1, 'rgba(40,24,10,0.35)'); }
    g.beginPath(); g.rect(nX0, T1, nX1 - nX0, 40); texFill(g, q, '#7a5630', TX.woodLV); rect(g, nX0, T1, nX1 - nX0, 2.5, hi(0.35)); rect(g, nX0, T1 + 38, nX1 - nX0, 2, lo(0.5));
    // 台钳
    (function () {
      var x = 360, y = T1 - 10;
      rect(g, x, y, 80, 60, '#3a4a5a'); bevel(g, x, y, 80, 60, 3, 0.2, 0.45); rect(g, x - 10, y - 20, 100, 22, '#4a5a6a');
      seg(g, x + 40, y + 60, x + 40, y + 100, 6, '#8a8e92'); seg(g, x + 10, y + 100, x + 70, y + 100, 5, '#a8acb0');
    })();
    // 台上：没做完的屋形木框（小小的钟壳）、刨子、墨斗、木块
    (function () {
      var cx = 820, by = T0 + 26;
      fillP(g, [cx - 70, by - 70, cx, by - 130, cx + 70, by - 70], '#a07c48');
      g.beginPath(); g.moveTo(cx - 58, by - 76); g.lineTo(cx, by - 120); g.lineTo(cx + 58, by - 76); stroke(g, 2, lo(0.35));
      g.beginPath(); g.rect(cx - 60, by - 72, 120, 72); texFill(g, q, '#a07c48', TX.woodL); rect(g, cx - 44, by - 60, 88, 48, '#3a2412');
      rect(g, cx - 60, by - 72, 120, 3, hi(0.3)); seg(g, cx - 60, by, cx + 60, by, 2, lo(0.4));
      g.beginPath(); g.rect(1040, T0 + 6, 130, 30); texFill(g, q, '#b88c5a', TX.woodL); fillP(g, [1090, T0 + 6, 1104, T0 + 6, 1110, T0 + 36, 1096, T0 + 36], '#2a1a0a');
      ell(g, 1270, T0 + 26, 28, 12, '#5a3414'); circle(g, 1270, T0 + 22, 10, '#2a1a0a'); seg(g, 1296, T0 + 24, 1360, T0 + 30, 1, '#1a1a1a');
      for (var b = 0; b < 3; b++) { rect(g, 560 + b * 46, T0 + 8 + b * 4, 38, 22, ['#c89a60', '#a87c48', '#b88c5a'][b]); }
    })();
    // 地上的刨花（锚点 600-1240, 840-960）
    (function () {
      var sr = K.rng(6620);
      for (var k = 0; k < M(q, 24, 50, 80); k++) {
        var sx = sr.range(610, 1230), sy = sr.range(850, 952), r = sr.range(8, 20), a0 = sr.range(0, TAU);
        g.beginPath(); for (var t = 0; t <= 18; t++) { var a = a0 + t / 18 * 4.2, rr = r * (1 - t / 26); var px = sx + Math.cos(a) * rr, py = sy + Math.sin(a) * rr * 0.5; if (t) g.lineTo(px, py); else g.moveTo(px, py); }
        stroke(g, sr.range(2, 4), sr() < 0.5 ? '#e8c890' : '#d8b070');
      }
      g.save(); blobPath(g, 920, 920, 320, 40, K.rng(6621), 16, 0.4); g.fillStyle = 'rgba(220,180,110,0.25)'; g.fill(); g.restore();
    })();
    var B1 = bulbLamp(g, q, 1060, 470, { s: 1.2, top: 70 }), B2 = bulbLamp(g, q, 520, 560, { s: 1.0, top: 70, lit: true });
    lightMap(g, q, '#423e4a', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,40,50,0.1)'], [1, 'rgba(40,30,24,0.12)']] },
      { x: 520, y: 520, r: 600, ry: 520, c: '#ffcf96', i: 0.55, fall: 0.3 },
      { x: 1060, y: 540, r: 600, ry: 520, c: '#ffcf96', i: 0.5, fall: 0.3 },
      { x: 1640, y: 300, r: 380, ry: 340, c: '#9aaccc', i: 0.4 }
    ]);
    windowGlow(g, q, WN, 0.16);
    shaft(g, q, [1460, 350, 1820, 350, 1500, 900, 1060, 900], '#b8c8e4', 0.05, 0, 350, 0, 900);
    bulbGlow(g, q, B1, 0.6); bulbGlow(g, q, B2, 0.6);
    if (q.light >= 2) K.motes(g, K.rng(6691), 40, 400, 200, 1200, 600, '#f8e8c8', 0.25);
    finish(g, q, { vig: 0.5 });
  }
  DM.HDBG.def('workshop', {
    draw: function (g, q) { drawWorkshop(g, q); },
    lights: [LT(520, 570, 200, '#ffcf96', 0.5, 0.03, 'lamp'), LT(1060, 480, 220, '#ffcf96', 0.55, 0.03, 'lamp'), LT(1640, 250, 300, '#a8b8d8', 0.3, 0, 'window')],
    key: { x: 0.2, color: '#ffd6a8', amb: '#322e3a', rim: 0.5 },
    outdoor: false
  });

  /* ================================================================
   * 浴场 bath（女浴）
   * ================================================================ */
  function smallTiles(g, q, x, y, w, h, ts, c1, c2, seed) {
    var rnd = K.rng(seed || 7);
    rect(g, x, y, w, h, '#6a7270');
    for (var yy = y; yy < y + h; yy += ts) for (var xx = x; xx < x + w; xx += ts) {
      rect(g, xx + 1.2, yy + 1.2, ts - 2.4, ts - 2.4, K.mix(c1, c2, rnd()));
      if (q.model >= 2) rect(g, xx + 2, yy + 2, ts - 6, 2, hi(0.15));
    }
  }
  function drawBath(g, q) {
    setKey(0);
    var i, R = Room(960, 430, 640, 1400), rnd = K.rng(6701);
    rect(g, 0, 0, W, 70, '#3a3e3e'); g.fillStyle = K.lin(g, 0, 0, 0, 70, [lo(0.45), lo(0.15)]); g.fillRect(0, 0, W, 70);
    for (i = 0; i < 12; i++) rect(g, i * 170, 0, 4, 70, lo(0.3));
    // 墙：上半灰泥（蒸汽熏黑）、下半小块白瓷砖
    texRect(g, q, 0, 70, W, 360, '#b8b8ae', TX.plaster);
    g.fillStyle = K.lin(g, 0, 70, 0, 430, [lo(0.35), lo(0.08)]); g.fillRect(0, 70, W, 360);
    weather(g, q, 0, 70, W, 360, { seed: 6702, wet: 0.3, moss: 0.1 });
    smallTiles(g, q, 0, 420, W, R.base - 420, M(q, 40, 30, 30), '#c8d4d4', '#a8b8ba', 6703);
    g.fillStyle = K.lin(g, 0, 420, 0, R.base, [lo(0.05), lo(0.25)]); g.fillRect(0, 420, W, R.base - 420);
    rect(g, 0, 414, W, 10, '#7a8482'); rect(g, 0, 414, W, 2, hi(0.25));
    // 地砖
    tileFloor(g, q, R, { tile: 70, col: ['#8a9494', '#7a8686'], seed: 6704, mortar: '#4a5250' });
    floorAO(g, q, R, 0.4);
    if (q.light >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = K.lin(g, 0, R.base, 0, H, ['rgba(160,190,200,0.12)', 'rgba(160,190,200,0)']); K.poly(g, [800, R.base, 1120, R.base, 1300, H, 620, H]); g.fill(); g.restore(); }
    // 高窗（锚点 720-1360, 120-320）：蒸汽的痕迹与被擦出的手指印
    var WN = { x: 732, y: 130, w: 616, h: 180 };
    (function () {
      var x = WN.x, y = WN.y, w = WN.w, h = WN.h;
      rect(g, x - 14, y - 14, w + 28, h + 28, '#4a5250');
      stormView(g, q, x, y, w, h, { kind: 'trees', seed: 6705, horizon: 0.8 });
      // 雾气
      g.fillStyle = 'rgba(220,228,232,0.55)'; g.fillRect(x, y, w, h);
      // 擦痕（露出外面）
      if (q.model >= 0) {
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalCompositeOperation = 'destination-out'; g.restore();
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
        var wr = K.rng(6706);
        for (var s = 0; s < 4; s++) { var sx = x + 80 + s * 120 + wr.range(-20, 20), sy = y + 40 + wr.range(0, 40); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 70, sy - 6 + s * 3); stroke(g, 12, 'rgba(40,52,60,0.45)'); g.beginPath(); g.moveTo(sx + 4, sy + 18); g.lineTo(sx + 66, sy + 13 + s * 3); stroke(g, 10, 'rgba(40,52,60,0.35)'); }
        for (s = 0; s < M(q, 6, 18, 30); s++) { var dx = x + wr() * w, dy = y + wr() * h * 0.6; seg(g, dx, dy, dx + wr.range(-2, 2), dy + wr.range(30, 90), 2, 'rgba(60,74,84,0.4)'); circle(g, dx, dy, 2.6, 'rgba(255,255,255,0.4)'); }
        g.restore();
      }
      for (var c = 1; c < 4; c++) rect(g, x + w * c / 4 - 4, y, 8, h, '#4a5250');
      rect(g, x, y + h / 2 - 3, w, 6, '#4a5250');
      rect(g, x - 20, y + h + 12, w + 40, 10, '#8a9492');
    })();
    // 后门（锚点 1760-1904, 240-720）
    var BD = woodDoor(g, q, 1770, 250, 126, 384, { glass: 'frost', gh: 0.44, col: '#5a4a38', gcols: 1, grows: 3 });
    // 水龙头一排（锚点 40-520, 440-680）
    (function () {
      // 台面
      rect(g, 30, 610, 500, 22, '#9aa4a4'); rect(g, 30, 610, 500, 2, hi(0.35)); rect(g, 30, 632, 500, 6, lo(0.35));
      for (var t = 0; t < 3; t++) {
        var tx = 110 + t * 160;
        // 小镜子
        rect(g, tx - 44, 450, 88, 104, '#7a8482'); g.fillStyle = K.lin(g, tx - 40, 454, tx + 40, 550, ['#b8c4c8', '#7a888c', '#a8b4b8']); g.fillRect(tx - 40, 454, 80, 96);
        g.fillStyle = 'rgba(230,236,238,0.5)'; g.fillRect(tx - 40, 454, 80, 96);
        // 冷热两个龙头 + 喷头
        for (var k = 0; k < 2; k++) {
          var kx = tx - 26 + k * 52;
          rect(g, kx - 5, 568, 10, 22, '#a8acb0'); g.fillStyle = metalGrad(g, kx - 5, 0, kx + 5, 0, '#c8ccd0'); g.fillRect(kx - 4, 588, 8, 16);
          circle(g, kx, 566, 9, k ? '#2a5aa8' : '#c83a2a'); circle(g, kx, 566, 4, '#d8dce0');
        }
        seg(g, tx, 450, tx, 420, 4, '#a8acb0');
        // 水滴
        if (t === 1) { circle(g, tx + 26, 608, 2.4, 'rgba(220,236,250,0.8)'); }
      }
      pipeH(g, q, 0, 540, 640, 12, '#8a8e92');
    })();
    // 木凳与水桶（锚点 80-480, 760-920）
    (function () {
      function stool(cx, by, s) {
        if (q.light >= 1) K.contact(g, cx, by, 60 * s, 8 * s, 0.55);
        fillP(g, [cx - 54 * s, by - 60 * s, cx + 54 * s, by - 60 * s, cx + 60 * s, by - 46 * s, cx - 60 * s, by - 46 * s], '#c8a070');
        g.beginPath(); g.rect(cx - 60 * s, by - 46 * s, 120 * s, 14 * s); texFill(g, q, '#a07c48', TX.woodL);
        rect(g, cx - 54 * s, by - 32 * s, 12 * s, 32 * s, '#7a5a30'); rect(g, cx + 42 * s, by - 32 * s, 12 * s, 32 * s, '#7a5a30');
      }
      stool(150, 900, 1); stool(300, 880, 0.9);
      // 木桶
      var bx = 430, by = 900;
      if (q.light >= 1) K.contact(g, bx, by, 46, 8, 0.55);
      g.beginPath(); g.moveTo(bx - 42, by - 70); g.lineTo(bx + 42, by - 70); g.lineTo(bx + 36, by); g.lineTo(bx - 36, by); g.closePath(); texFill(g, q, '#b88c5a', TX.woodLV);
      g.fillStyle = K.lin(g, bx - 42, 0, bx + 42, 0, [lo(0.3), hi(0.1), lo(0.4)]); g.fill();
      rect(g, bx - 41, by - 58, 82, 5, '#5a5e62'); rect(g, bx - 38, by - 16, 76, 5, '#5a5e62');
      ell(g, bx, by - 70, 42, 10, '#5a3a1e'); ell(g, bx, by - 68, 36, 7, 'rgba(160,190,200,0.6)');
    })();
    // 大浴池（锚点 560-1600, 600-880）：水已经放空，池底露出排水孔
    (function () {
      var x0 = 560, x1 = 1600, y0 = 600, y1 = 870;
      var far0 = 590, far1 = 1570, fy = 612;
      // 池内：后壁 + 池底
      smallTiles(g, q, far0, fy + 14, far1 - far0, 100, 26, '#7aa4b0', '#5a8a98', 6710);
      g.fillStyle = K.lin(g, 0, fy, 0, fy + 114, [lo(0.35), lo(0.1)]); g.fillRect(far0, fy + 14, far1 - far0, 100);
      var bot = [far0, fy + 114, far1, fy + 114, x1 - 20, y1 - 22, x0 + 20, y1 - 22];
      K.poly(g, bot); g.fillStyle = '#6a98a4'; g.fill();
      if (q.tex > 0) { g.save(); K.poly(g, bot); g.clip(); smallTiles(g, q, x0, fy + 114, x1 - x0, y1 - fy - 114, 34, '#7aa8b4', '#5a8c9a', 6711); g.restore(); }
      K.poly(g, bot); g.fillStyle = K.lin(g, 0, fy + 114, 0, y1, [lo(0.25), lo(0.05)]); g.fill();
      // 池侧（左右的斜面）
      fillP(g, [x0, y0, far0, fy, far0, fy + 114, x0 + 20, y1 - 22], '#4a7a88'); fillP(g, [x1, y0, far1, fy, far1, fy + 114, x1 - 20, y1 - 22], '#5a8a98');
      // 残留的水与水渍
      g.save(); blobPath(g, 1080, 820, 150, 22, K.rng(6712), 16, 0.4); g.fillStyle = 'rgba(160,200,210,0.45)'; g.fill(); g.restore();
      ell(g, 1040, 808, 60, 4, 'rgba(255,255,255,0.25)');
      // 排水孔（锚点 1040-1120, 800-840）：空的，没有塞子
      ell(g, 1080, 822, 30, 12, '#3a4a4e'); ell(g, 1080, 822, 24, 9, '#0a0e10');
      if (q.model >= 1) for (var r = 0; r < 4; r++) seg(g, 1060 + r * 13, 816, 1060 + r * 13, 828, 1.5, '#5a6a6e');
      ell(g, 1080, 816, 30, 6, 'rgba(255,255,255,0.12)');
      // 池沿（后、近）
      fillP(g, [x0 - 10, y0 - 6, x1 + 10, y0 - 6, far1 + 6, fy + 14, far0 - 6, fy + 14], '#d8dcd8');
      fillP(g, [x0 - 10, y0 - 6, x1 + 10, y0 - 6, x1 + 10, y0 + 2, x0 - 10, y0 + 2], '#eef0ec');
      g.beginPath(); g.rect(x0 - 20, y1 - 22, x1 - x0 + 40, 24); g.fillStyle = K.lin(g, 0, y1 - 22, 0, y1 + 2, ['#e8ece8', '#a8b0ae']); g.fill();
      g.beginPath(); g.rect(x0 - 20, y1 + 2, x1 - x0 + 40, 18); g.fillStyle = '#7a8684'; g.fill();
      rect(g, x0 - 20, y1 - 22, x1 - x0 + 40, 2, hi(0.5));
      // 左右的池沿立面
      fillP(g, [x0 - 20, y1 - 22, x0 - 10, y0 - 6, x0 - 2, y0 + 2, x0 + 4, y1 - 22], '#b8c0be'); fillP(g, [x1 + 20, y1 - 22, x1 + 10, y0 - 6, x1 + 2, y0 + 2, x1 - 4, y1 - 22], '#a8b0ae');
      if (q.light >= 1) K.contact(g, (x0 + x1) / 2, y1 + 20, (x1 - x0) * 0.55, 14, 0.5);
      // 池边墙上的挂钩（锚点 1520-1600, 520-616）：应该挂着带铁链的橡胶塞——空着
      var hx = 1560, hy = 540;
      rect(g, hx - 12, hy - 16, 24, 30, '#a8acb0'); bevel(g, hx - 12, hy - 16, 24, 30, 2, 0.3, 0.4); circle(g, hx, hy - 8, 2, '#5a5e62'); circle(g, hx, hy + 8, 2, '#5a5e62');
      g.beginPath(); g.moveTo(hx, hy + 14); g.lineTo(hx, hy + 40); g.quadraticCurveTo(hx, hy + 60, hx + 16, hy + 56); g.lineTo(hx + 18, hy + 46); stroke(g, 4.5, '#b8bcc0');
      g.beginPath(); g.moveTo(hx + 1, hy + 16); g.lineTo(hx + 1, hy + 40); stroke(g, 1.2, hi(0.5));
      // 挂钩下瓷砖上的锈色水痕（链子长年挂着的痕迹）
      g.fillStyle = K.lin(g, 0, hy + 56, 0, hy + 120, ['rgba(130,80,40,0.35)', 'rgba(130,80,40,0)']); g.fillRect(hx - 4, hy + 56, 8, 64);
    })();
    // 竹篮（锚点 1600-1880, 680-880）：更衣处的矮架
    (function () {
      var x = 1610, y = 770, w = 260, h = 100;
      box(g, q, R, x, y, w, h, 0.9, { col: '#7a5a34', t: TX.woodL });
      if (q.light >= 1) K.contact(g, x + w / 2, y + h, w * 0.6, 10, 0.5);
      for (var b = 0; b < 2; b++) {
        var bx = x + 16 + b * 124, by = y + 2, bw = 112, bh = 80;
        g.beginPath(); g.moveTo(bx, by - bh); g.lineTo(bx + bw, by - bh); g.lineTo(bx + bw - 8, by); g.lineTo(bx + 8, by); g.closePath();
        g.fillStyle = K.lin(g, bx, 0, bx + bw, 0, ['#8a6a3a', '#c8a468', '#9a7a44']); g.fill();
        if (q.model >= 1) { for (var r = 0; r < 7; r++) seg(g, bx + 4, by - bh + 8 + r * 11, bx + bw - 4, by - bh + 8 + r * 11, 1.5, 'rgba(70,50,20,0.5)'); for (var c = 0; c < 10; c++) seg(g, bx + 8 + c * 10.5, by - bh, bx + 10 + c * 10, by, 1, 'rgba(70,50,20,0.35)'); }
        ell(g, bx + bw / 2, by - bh, bw / 2, 8, '#6a4a22');
        if (b === 0) { g.fillStyle = '#e8e4dc'; g.beginPath(); g.moveTo(bx + 14, by - bh); g.quadraticCurveTo(bx + 50, by - bh - 30, bx + 96, by - bh - 4); g.lineTo(bx + 80, by - bh + 10); g.closePath(); g.fill(); rect(g, bx + 70, by - bh - 2, 40, 30, '#d8e0e8'); }
      }
    })();
    var B1 = bulbLamp(g, q, 960, 380, { s: 1.1, top: 70, shadeCol: '#4a5a58' });
    lightMap(g, q, '#4a5058', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(40,46,54,0.14)'], [1, 'rgba(40,44,46,0.12)']] },
      { x: 1040, y: 230, r: 700, ry: 400, c: '#b8c8d8', i: 0.45 },
      { x: 960, y: 520, r: 700, ry: 520, c: '#ffd8a8', i: 0.45, fall: 0.3 },
      { x: 960, y: 900, r: 900, ry: 260, c: '#a8b8c0', i: 0.25 }
    ]);
    windowGlow(g, q, WN, 0.22, '200,210,220');
    bulbGlow(g, q, B1, 0.55);
    // 蒸汽
    if (q.light >= 1) { for (i = 0; i < M(q, 0, 4, 7); i++) K.blob(g, 600 + rnd() * 900, 200 + rnd() * 400, 180 + rnd() * 160, '#d8e0e4', 0.06); }
    finish(g, q, { vig: 0.5 });
    void BD;
  }
  DM.HDBG.def('bath', {
    draw: function (g, q) { drawBath(g, q); },
    lights: [LT(960, 390, 260, '#ffd8a8', 0.5, 0.03, 'lamp'), LT(1040, 220, 400, '#c8d8e8', 0.35, 0, 'window')],
    key: { x: 0, color: '#e8eef4', amb: '#363c46', rim: 0.5 },
    outdoor: false
  });

  /* ================================================================
   * 锅炉房 boiler_room
   * ================================================================ */
  function drawBoiler(g, q) {
    setKey(0.2);
    var i, R = Room(960, 420, 860, 1400), rnd = K.rng(6801);
    rect(g, 0, 0, W, 60, '#1a1a1a');
    backWall(g, q, R, { top: 60, dado: 0, seed: 6802, wet: 0.35, moss: 0.1 });
    // 墙面熏黑
    g.fillStyle = K.lin(g, 0, 60, 0, 500, ['rgba(10,8,6,0.55)', 'rgba(10,8,6,0)']); g.fillRect(0, 60, W, 440);
    concreteFloor(g, q, R, { seed: 6803, far: '#2a2a28', near: '#4a4a46', joint: 300 });
    floorAO(g, q, R, 0.5);
    // 顶上的管道
    pipeH(g, q, 0, W, 96, 30, '#5a4a3a'); pipeH(g, q, 300, W, 140, 18, '#4a4e52');
    for (i = 0; i < 6; i++) flangeV(g, 200 + i * 320, 96, 22, '#4a3a2a');
    // 巡视日志板（锚点 800-1040, 160-400）
    (function () {
      var x = 810, y = 172, w = 220, h = 220;
      wallShadow(g, q, x, y, w, h, 0.45);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#6a5a3a', TX.woodL); bevel(g, x, y, w, h, 4, 0.2, 0.45);
      rect(g, x + w / 2 - 30, y - 6, 60, 22, '#8a8e92'); rect(g, x + w / 2 - 30, y - 6, 60, 3, hi(0.4));
      rect(g, x + 16, y + 16, w - 32, h - 28, '#ece6d4');
      K.text(g, '巡視日誌', x + w / 2, y + 34, 15, '#1a1a1a', { weight: 'bold' });
      for (var l = 0; l < 9; l++) {
        var ly = y + 54 + l * 16;
        rect(g, x + 22, ly, w - 44, 1, 'rgba(40,40,60,0.4)');
        if (l < 7 && q.model >= 1) { K.text(g, (17 + l) % 24 + ':00', x + 40, ly - 6, 10, 'rgba(30,30,80,0.8)'); rect(g, x + 76, ly - 9, 30 + (l * 13) % 40, 2, 'rgba(30,30,80,0.65)'); rect(g, x + 140, ly - 9, 20 + (l * 7) % 30, 2, 'rgba(30,30,80,0.65)'); }
      }
      seg(g, x + w - 10, y + 10, x + w + 8, y + 120, 1, '#d8ccac'); rect(g, x + w + 4, y + 120, 5, 50, '#c8a040');
    })();
    // 雨量计读数表（锚点 1080-1240, 200-360）
    (function () {
      var cx = 1160, cy = 280, r = 66;
      rect(g, cx - 82, cy - 82, 164, 164, '#2a3030'); bevel(g, cx - 82, cy - 82, 164, 164, 4, 0.18, 0.5);
      circle(g, cx, cy, r + 6, '#8a8e92'); circle(g, cx, cy, r, '#ece6d4');
      for (var t = 0; t <= 10; t++) { var a = PI * 0.75 + t / 10 * PI * 1.5; seg(g, cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72, cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9, t % 5 ? 1.5 : 3, '#1a1a1a'); }
      g.beginPath(); g.arc(cx, cy, r * 0.8, PI * 0.75 + PI * 1.5 * 0.75, PI * 2.25); stroke(g, 5, 'rgba(200,40,30,0.7)');
      var na = PI * 0.75 + 0.82 * PI * 1.5; seg(g, cx, cy, cx + Math.cos(na) * r * 0.82, cy + Math.sin(na) * r * 0.82, 3, '#a81c14'); circle(g, cx, cy, 6, '#1a1a1a');
      K.text(g, '雨量 mm/h', cx, cy + 28, 11, '#1a1a1a', { weight: 'bold' });
      g.fillStyle = K.lin(g, cx - r, cy - r, cx + r, cy + r, ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)']); circle(g, cx, cy, r, g.fillStyle);
      // 引线
      seg(g, cx, cy - 82, cx, 140, 4, '#2a2a2a');
    })();
    // 老锅炉（锚点 40-520, 160-840）
    (function () {
      var x = 60, w = 440, top = 200, bot = 830;
      // 烟道
      pipeV(g, q, 280, 0, top, 70, '#3a3430'); for (var f = 0; f < 3; f++) flangeV(g, 280, 40 + f * 60, 70, '#2a2420');
      // 圆筒（铆钉 + 锈）
      g.fillStyle = cylGrad(g, x, w, '#5a3e2e'); g.fillRect(x, top, w, bot - top);
      if (q.tex > 0) { g.save(); g.beginPath(); g.rect(x, top, w, bot - top); texFill(g, q, '#5a3e2e', TX.rust, 0, 0, 1, 1, 0.45); g.restore(); g.fillStyle = cylGrad(g, x, w, 'rgba(0,0,0,0)'); g.fillStyle = K.lin(g, x, 0, x + w, 0, [lo(0.5), hi(0.06), lo(0.1), lo(0.55)]); g.fillRect(x, top, w, bot - top); }
      ell(g, x + w / 2, top, w / 2, 40, '#4a3428'); ell(g, x + w / 2, top, w / 2 - 20, 30, '#3a2a20');
      for (var b = 0; b < 4; b++) {
        var by = top + 40 + b * 150;
        rect(g, x, by, w, 14, lo(0.3)); rect(g, x, by, w, 2, hi(0.1));
        if (q.model >= 1) for (var rv = 0; rv < 18; rv++) { var rx = x + 14 + rv * (w - 28) / 17; circle(g, rx, by + 7, 3, '#3a2a20'); circle(g, rx - 1, by + 6, 1.2, hi(0.25)); }
      }
      // 炉门
      var dx = x + w / 2 - 80, dy = 560;
      rect(g, dx - 10, dy - 10, 180, 150, '#1a1614');
      g.fillStyle = metalGrad(g, dx, dy, dx + 160, dy + 130, '#3a3a38'); g.fillRect(dx, dy, 160, 130);
      for (var s = 0; s < 4; s++) rect(g, dx + 20, dy + 40 + s * 16, 120, 6, '#ff8a3a');
      g.fillStyle = K.rad(g, dx + 80, dy + 70, 4, 90, ['rgba(255,140,50,0.5)', 'rgba(255,140,50,0)']); g.fillRect(dx - 40, dy - 30, 240, 190);
      rect(g, dx + 140, dy + 50, 30, 12, '#5a5a56');
      // 压力表与水位计
      circle(g, x + 120, 330, 34, '#2a2a28'); circle(g, x + 120, 330, 28, '#e8e2d0'); seg(g, x + 120, 330, x + 136, 312, 2.5, '#a81c14'); circle(g, x + 120, 330, 4, '#1a1a1a');
      g.beginPath(); g.arc(x + 120, 330, 22, PI * 0.8, PI * 2.2); stroke(g, 1, '#3a3a3a');
      rect(g, x + 330, 300, 22, 140, '#2a2a28'); rect(g, x + 336, 306, 10, 128, 'rgba(160,200,220,0.5)'); rect(g, x + 336, 380, 10, 54, 'rgba(90,140,170,0.8)');
      // 阀门轮
      var vx = x + w - 10, vy = 470; g.beginPath(); g.arc(vx, vy, 30, 0, TAU); stroke(g, 6, '#a81c14'); for (var sp = 0; sp < 4; sp++) { var a = sp / 4 * TAU; seg(g, vx, vy, vx + Math.cos(a) * 28, vy + Math.sin(a) * 28, 4, '#a81c14'); }
      rect(g, x - 10, bot - 20, w + 20, 30, '#2a2420');
      if (q.light >= 1) K.contact(g, x + w / 2, bot + 10, w * 0.6, 16, 0.6);
      pipeH(g, q, x + w, 640, 420, 22, '#5a4a3a');
    })();
    // 发电机（锚点 640-1280, 480-840）+ 油位表 + 排放阀
    (function () {
      var x = 650, y = 560, w = 620, h = 260;
      // 底座
      box(g, q, R, x - 20, y + h - 30, w + 40, 50, 0.92, { col: '#2a2c2c', t: TX.iron });
      // 机体
      box(g, q, R, x, y, w * 0.62, h - 30, 0.92, { col: '#3a5a4a', t: TX.ironG, topCol: '#4a6a5a' });
      // 散热格栅
      for (var r = 0; r < 10; r++) rect(g, x + 24, y + 30 + r * 18, w * 0.62 - 48, 8, '#1a2420');
      rect(g, x + 20, y + 10, 100, 14, '#e8e2d0'); K.text(g, 'DIESEL 25kVA', x + 70, y + 17, 9, '#1a1a1a', { weight: 'bold', font: 'Arial,sans-serif' });
      // 排气管
      pipeV(g, q, x + 60, 160, y, 24, '#3a3430'); flangeV(g, x + 60, y - 10, 24, '#2a2420');
      // 油箱（右侧，圆筒横放）
      var tx = x + w * 0.62 + 10, tw = w * 0.38 - 10, ty = y + 70, th = h - 100;
      g.fillStyle = K.lin(g, 0, ty, 0, ty + th, ['#7a2a1e', '#c84a32', '#8a2e20', '#3a120c']); K.rr(g, tx, ty, tw, th, th / 2); g.fill();
      if (q.tex > 0) { K.rr(g, tx, ty, tw, th, th / 2); texFill(g, q, '#8a2e20', TX.rust, 0, 0, 1, 1, 0.25); }
      rect(g, tx + 30, ty, 8, th, lo(0.3)); rect(g, tx + tw - 38, ty, 8, th, lo(0.3));
      K.text(g, '燃料', tx + tw / 2, ty + th / 2, 20, 'rgba(240,230,210,0.85)', { weight: 'bold' });
      // 油位表（锚点 1000-1120, 440-520）
      var gx = 1060, gy = 480;
      rect(g, gx - 6, gy + 20, 12, ty - gy - 18, '#2a2a28');
      circle(g, gx, gy, 38, '#1a1a1a'); circle(g, gx, gy, 32, '#ece6d4');
      for (var t = 0; t <= 4; t++) { var a = PI + t / 4 * PI; seg(g, gx + Math.cos(a) * 22, gy + Math.sin(a) * 22, gx + Math.cos(a) * 29, gy + Math.sin(a) * 29, 2, '#1a1a1a'); }
      K.text(g, 'E', gx - 22, gy + 8, 9, '#a81c14', { weight: 'bold' }); K.text(g, 'F', gx + 22, gy + 8, 9, '#1a1a1a', { weight: 'bold' });
      var fa = PI + 0.28 * PI; seg(g, gx, gy, gx + Math.cos(fa) * 26, gy + Math.sin(fa) * 26, 2.5, '#a81c14'); circle(g, gx, gy, 4, '#1a1a1a');
      g.fillStyle = K.lin(g, gx - 32, gy - 32, gx + 32, gy + 32, ['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']); circle(g, gx, gy, 32, g.fillStyle);
      // 排放阀（锚点 1200-1280, 760-816）
      var vx = 1238, vy = 790;
      pipeV(g, q, vx, ty + th - 10, vy, 16, '#5a5a56');
      rect(g, vx - 20, vy - 10, 40, 24, '#4a4a46'); bevel(g, vx - 20, vy - 10, 40, 24, 2, 0.2, 0.4);
      g.save(); g.translate(vx, vy - 18); g.rotate(-0.3); rect(g, -26, -4, 52, 8, '#c83a2a'); g.restore();
      // 阀下的一滩油
      g.save(); blobPath(g, vx + 10, 850, 60, 12, K.rng(6810), 12, 0.4); g.fillStyle = 'rgba(20,18,16,0.6)'; g.fill(); g.restore();
      // 发动机细节：曲轴皮带轮
      circle(g, x + 40, y + h - 90, 40, '#1a1c1c'); circle(g, x + 40, y + h - 90, 30, '#5a5e5e'); circle(g, x + 40, y + h - 90, 8, '#1a1a1a');
      if (q.light >= 1) K.contact(g, x + w / 2, y + h + 20, w * 0.6, 18, 0.6);
    })();
    // 油桶 + 手摇泵（锚点 drums 1360-1680, 520-840；pump 1320-1400, 440-600）
    (function () {
      function drum(cx, by, s, col) {
        var w = 110 * s, h = 170 * s;
        if (q.light >= 1) K.contact(g, cx, by, w * 0.6, 10, 0.6);
        g.fillStyle = cylGrad(g, cx - w / 2, w, col); g.fillRect(cx - w / 2, by - h, w, h);
        if (q.tex > 0) { g.save(); g.beginPath(); g.rect(cx - w / 2, by - h, w, h); texFill(g, q, col, TX.rust, 0, 0, 1, 1, 0.25); g.restore(); }
        for (var r = 0; r < 2; r++) { var ry = by - h * (0.33 + r * 0.33); rect(g, cx - w / 2, ry - 3, w, 6, lo(0.35)); rect(g, cx - w / 2, ry - 3, w, 1.5, hi(0.2)); }
        ell(g, cx, by - h, w / 2, 10 * s, K.shade(col, -0.2)); ell(g, cx, by - h, w / 2 - 6, 7 * s, K.shade(col, 0.1)); circle(g, cx + w * 0.22, by - h, 5 * s, '#1a1a1a');
      }
      drum(1430, 836, 1, '#2a4a6a'); drum(1550, 840, 1, '#6a5a2a'); drum(1660, 830, 0.95, '#2a4a6a');
      drum(1490, 666, 0.9, '#6a2a1e');
      // 手摇泵（插在左边那只桶上）
      var px = 1345, pb = 836 - 170;
      pipeV(g, q, px + 40, pb - 120, pb + 4, 12, '#6a6e72');
      rect(g, px + 22, pb - 160, 36, 50, '#a81c14'); rect(g, px + 22, pb - 160, 36, 3, hi(0.3));
      seg(g, px + 40, pb - 150, px - 10, pb - 190, 5, '#3a3a3a'); circle(g, px - 12, pb - 192, 6, '#1a1a1a');
      g.beginPath(); g.moveTo(px + 58, pb - 130); g.quadraticCurveTo(px + 90, pb - 120, px + 80, pb - 60); stroke(g, 6, '#1a1a1a');
      void px;
    })();
    // 工具墙（锚点 1680-1896, 160-640）
    (function () {
      var x = 1690, y = 170, w = 200, h = 460;
      wallShadow(g, q, x, y, w, h, 0.4);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#5a4a32', TX.woodLV); g.fillStyle = lo(0.25); g.fillRect(x, y, w, h);
      // 扳手
      for (var k = 0; k < 5; k++) { var wx = x + 24 + k * 34, len = 70 + k * 14; circle(g, wx, y + 30, 3, '#1a1a1a'); g.fillStyle = metalGrad(g, wx - 5, 0, wx + 5, 0, '#a8acb0'); g.fillRect(wx - 5, y + 36, 10, len); g.beginPath(); g.arc(wx, y + 36 + len + 8, 11, 0, TAU); stroke(g, 5, '#a8acb0'); }
      // 铁锹
      g.fillStyle = cylGrad(g, x + 40, 12, '#8a6a3a'); g.fillRect(x + 40, y + 200, 12, 180); fillP(g, [x + 20, y + 380, x + 72, y + 380, x + 66, y + 450, x + 46, y + 460, x + 26, y + 450], '#5a5e62');
      // 管钳、绳子
      g.save(); g.translate(x + 130, y + 210); g.rotate(0.1); rect(g, -7, 0, 14, 160, '#a81c14'); rect(g, -16, -20, 32, 26, '#5a5e62'); g.restore();
      g.beginPath(); for (var c = 0; c < 4; c++) { g.moveTo(x + 150 + c * 4, y + 400); g.arc(x + 150, y + 400, 30 - c * 4, 0, TAU); } stroke(g, 3, '#b8a070');
      // 手电筒
      rect(g, x + 100, y + 420, 50, 18, '#c8a020'); rect(g, x + 150, y + 416, 14, 26, '#3a3a3a');
    })();
    // 门外的水沟（锚点 1520-1920, 880-1000）：地上有油膜
    (function () {
      var pts = [1500, 880, W, 870, W, 1000, 1530, 1000];
      K.poly(g, pts); g.fillStyle = '#141414'; g.fill();
      K.poly(g, [1514, 896, W, 888, W, 984, 1542, 986]); g.fillStyle = K.lin(g, 0, 890, 0, 986, ['#1a2228', '#2a3640']); g.fill();
      // 油膜（彩虹）
      if (q.light >= 0) {
        g.save(); K.poly(g, [1514, 896, W, 888, W, 984, 1542, 986]); g.clip(); g.globalCompositeOperation = 'lighter';
        var oc = ['rgba(200,60,160,0.22)', 'rgba(60,160,200,0.22)', 'rgba(200,190,60,0.2)', 'rgba(60,200,120,0.18)'];
        for (var k = 0; k < 6; k++) { var cx = 1600 + k * 60 + (k % 2) * 20, cy = 935 + (k % 3) * 10; g.beginPath(); K.ellipse(g, cx, cy, 70 - k * 4, 18); g.lineWidth = 6; g.strokeStyle = oc[k % 4]; g.stroke(); g.beginPath(); K.ellipse(g, cx, cy, 50 - k * 3, 12); g.strokeStyle = oc[(k + 1) % 4]; g.stroke(); }
        g.restore();
      }
      rect(g, 1500, 876, 420, 8, '#3a3a38'); rect(g, 1500, 876, 420, 1.5, hi(0.2));
      if (q.model >= 1) for (var gr = 0; gr < 6; gr++) rect(g, 1550 + gr * 60, 880, 6, 110, 'rgba(40,40,40,0.6)');
    })();
    var B1 = bulbLamp(g, q, 640, 270, { s: 1.1, top: 150, shadeCol: '#3a3a38' }), B2 = bulbLamp(g, q, 1500, 260, { s: 1.1, top: 150, shadeCol: '#3a3a38' });
    lightMap(g, q, '#3c3a44', [
      { lin: [0, 0, 0, H], stops: [[0, 'rgba(30,30,36,0.15)'], [1, 'rgba(40,34,30,0.12)']] },
      { x: 640, y: 440, r: 620, ry: 480, c: '#ffcf96', i: 0.5, fall: 0.3 },
      { x: 920, y: 280, r: 300, ry: 200, c: '#ffcf96', i: 0.25 },
      { x: 1500, y: 420, r: 560, ry: 460, c: '#ffcf96', i: 0.45, fall: 0.3 },
      { x: 280, y: 640, r: 320, ry: 260, c: '#ff8a40', i: 0.4 }
    ]);
    bulbGlow(g, q, B1, 0.55); bulbGlow(g, q, B2, 0.55);
    if (q.light >= 1) K.glow(g, 280, 630, 160, '#ff7a30', 0.25);
    if (q.light >= 2) K.motes(g, K.rng(6891), 30, 400, 200, 1200, 600, '#ffe0c0', 0.2);
    finish(g, q, { vig: 0.55 });
    void rnd;
  }
  DM.HDBG.def('boiler_room', {
    draw: function (g, q) { drawBoiler(g, q); },
    lights: [LT(640, 280, 240, '#ffcf96', 0.5, 0.06, 'lamp'), LT(1500, 270, 240, '#ffcf96', 0.5, 0.06, 'lamp'), LT(280, 630, 160, '#ff7a30', 0.5, 0.35, 'fire')],
    key: { x: 0.2, color: '#ffd6a8', amb: '#302c34', rim: 0.5 },
    outdoor: false
  });

  /* @@ROOMS@@ */
})(typeof window !== 'undefined' ? window : globalThis);
