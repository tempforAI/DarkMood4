/* DARK MOOD Ⅳ 刑场与暗处 HD 背景（DM.HDBG）
 * ------------------------------------------------------------------
 * kyokai_room  execution_room  button_room(+clock)  viewing_room  gallows_basement  chapel
 * punish_corridor(+flood)  punish_cell(+flood)
 * 设计坐标 1920x1080；锚点 = locations.js × 4。2008 年 9 月，台风中的不归谷，明治末年红砖监狱的东北角刑场与五舍半地下。
 * 气氛：冰冷、安静、沉重——干净得像医院；红框的踏板与垂下的旧绳是唯一的强调色。不画人、不画血。
 * 光照流程：反照率 → AO/接触阴影 → 低分辨率光照贴图 multiply → 自发光（灯、烛、红灯、水面反光、浮尘）。
 * 规则：ES5；不用 ctx.filter / Path2D / roundRect；shadowBlur 只经 K.shadow；确定性随机（K.rng）。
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
  function hi(a) { return 'rgba(244,246,250,' + a + ')'; }
  function warm(a) { return 'rgba(255,232,200,' + a + ')'; }
  function lo(a) { return 'rgba(0,0,0,' + a + ')'; }
  function circle(g, x, y, r, st) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = st; g.fill(); }
  function ell(g, x, y, rx, ry, st) { K.ellipse(g, x, y, rx, ry); g.fillStyle = st; g.fill(); }
  function stroke(g, w, st) { g.lineWidth = w; g.strokeStyle = st; g.stroke(); }
  function seg(g, x0, y0, x1, y1, w, st) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); stroke(g, w, st); }
  function txt(g, s, x, y, size, col, o) { o = o || {}; K.text(g, s, x, y, size, col, o); }
  function cylGrad(g, x, w, col, o) {
    o = o || {};
    var h = KX <= 0 ? 0.32 : 0.68;
    return K.lin(g, x, 0, x + w, 0, [
      [0, K.shade(col, -0.55)], [Math.max(0.05, h - 0.22), K.shade(col, -0.05)],
      [h, K.shade(col, o.spec || 0.28)], [Math.min(0.95, h + 0.2), col], [1, K.shade(col, -0.6)]]);
  }
  function cyl(g, x, y, w, h, col, o) { g.fillStyle = cylGrad(g, x, w, col, o); g.fillRect(x, y, w, h); }
  function vcylGrad(g, y, h, col) {
    return K.lin(g, 0, y, 0, y + h, [[0, K.shade(col, -0.45)], [0.3, K.shade(col, 0.3)], [0.55, col], [1, K.shade(col, -0.6)]]);
  }
  function metalGrad(g, x0, y0, x1, y1, base) {
    return K.lin(g, x0, y0, x1, y1, [[0, K.shade(base, -0.6)], [0.3, K.shade(base, -0.1)], [0.45, K.shade(base, 0.45)],
      [0.55, K.shade(base, 0.1)], [0.8, K.shade(base, -0.35)], [1, K.shade(base, -0.65)]]);
  }
  function brassGrad(g, x0, y0, x1, y1) {
    return K.lin(g, x0, y0, x1, y1, [[0, '#4a3410'], [0.3, '#a07a30'], [0.48, '#f0d68a'], [0.6, '#b8903e'], [1, '#3a2808']]);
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
  // 在当前路径上以混合模式叠加纹理（斑驳、水渍）
  function texOver(g, q, t, mode, a, ox, oy) {
    if (q.tex <= 0) return;
    g.save(); g.globalCompositeOperation = mode || 'multiply'; texFill(g, q, '#808080', t, ox, oy, 1, 1, a); g.restore();
  }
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
  // 柔和的线状暗影（墙角 / 墙脚接缝）
  function softLine(g, x0, y0, x1, y1, w, a) {
    g.save(); g.lineCap = 'round';
    for (var i = 0; i < 3; i++) { seg(g, x0, y0, x1, y1, w * (1 - i * 0.3), lo(a / 3)); }
    g.restore();
  }
  function rivet(g, x, y, r) {
    circle(g, x, y, r, 'rgba(20,20,22,0.85)');
    circle(g, x - r * 0.3, y - r * 0.3, r * 0.45, 'rgba(255,255,255,0.22)');
  }
  function LT(x, y, r, color, i, flicker, kind) { return { x: x, y: y, r: r, color: color, i: i, flicker: flicker || 0, kind: kind }; }
  function glowOn(g, fn) { g.save(); g.globalCompositeOperation = 'lighter'; fn(); g.restore(); }
  function dust(g, q, seed, n, x, y, w, h, col, a) { if (q.light >= 2) K.motes(g, K.rng(seed), n, x, y, w, h, col || '#dfe6f4', a || 0.3); }
  function sagWire(g, x0, y0, x1, y1, sag, w, col) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); stroke(g, w, col); }

  /* ================================================================
   * 单点透视房间（真透视：所有棱线都汇向消失点）
   *   后墙矩形 (bx,by)-(bx1,by1)，消失点 (vx,vy)。k = 后墙平面上的点向前推的缩放（k>1 更近）
   * ================================================================ */
  function PR(vx, vy, bx, by, bx1, by1) {
    var R = { vx: vx, vy: vy, bx: bx, by: by, bx1: bx1, by1: by1, base: by1 };
    R.kN = (H - vy) / (by1 - vy);                                 // 屏幕底边处的地面深度
    R.p = function (x, y, k) { return [vx + (x - vx) * k, vy + (y - vy) * k]; };
    R.fp = function (X, k) { return [vx + (X - vx) * k, vy + (by1 - vy) * k]; };     // 地面点
    R.cp = function (X, k) { return [vx + (X - vx) * k, vy + (by - vy) * k]; };      // 天花点
    R.fy = function (k) { return vy + (by1 - vy) * k; };
    R.kAtY = function (y) { return (y - vy) / (by1 - vy); };
    R.kL = function (x) { return (x - vx) / (bx - vx); };
    R.kR = function (x) { return (x - vx) / (bx1 - vx); };
    // 侧墙上的点：屏幕 x 与高度比例 v（0=天花线，1=地面线）；height(Y) 用后墙坐标 Y 表示高度
    R.wL = function (x, v) { var k = R.kL(x); return [x, vy + (by + v * (by1 - by) - vy) * k]; };
    R.wR = function (x, v) { var k = R.kR(x); return [x, vy + (by + v * (by1 - by) - vy) * k]; };
    R.wLY = function (x, Y) { var k = R.kL(x); return [x, vy + (Y - vy) * k]; };
    R.wRY = function (x, Y) { var k = R.kR(x); return [x, vy + (Y - vy) * k]; };
    var KF = 8;
    R.faces = {
      back: [bx, by, bx1, by, bx1, by1, bx, by1],
      ceil: [bx, by, bx1, by].concat(R.p(bx1, by, KF), R.p(bx, by, KF)),
      floor: [bx, by1, bx1, by1].concat(R.p(bx1, by1, KF), R.p(bx, by1, KF)),
      left: [bx, by].concat(R.p(bx, by, KF), R.p(bx, by1, KF), [bx, by1]),
      right: [bx1, by].concat(R.p(bx1, by, KF), R.p(bx1, by1, KF), [bx1, by1])
    };
    return R;
  }
  function floorQuad(R, X0, X1, k0, k1) {
    var a = R.fp(X0, k0), b = R.fp(X1, k0), c = R.fp(X1, k1), e = R.fp(X0, k1);
    return [a[0], a[1], b[0], b[1], c[0], c[1], e[0], e[1]];
  }
  function ceilQuad(R, X0, X1, k0, k1) {
    var a = R.cp(X0, k0), b = R.cp(X1, k0), c = R.cp(X1, k1), e = R.cp(X0, k1);
    return [a[0], a[1], b[0], b[1], c[0], c[1], e[0], e[1]];
  }
  // 侧墙上的四边形：屏幕 x0..x1，高度比例 v0..v1
  function sideQuad(R, side, x0, x1, v0, v1) {
    var f = side === 'L' ? R.wL : R.wR, a = f(x0, v0), b = f(x1, v0), c = f(x1, v1), d = f(x0, v1);
    return [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]];
  }
  // 侧墙上的映射：单位坐标 (u: 0..1 沿 x0→x1, w: 0..1 沿 v0→v1) → 屏幕
  function sideMap(R, side, x0, x1, v0, v1) {
    var f = side === 'L' ? R.wL : R.wR;
    return function (u, w) { var x = lerp(x0, x1, u); return f(x, lerp(v0, v1, w)); };
  }
  function mapPoly(g, f, uv) {
    g.beginPath();
    for (var i = 0; i < uv.length; i += 2) { var p = f(uv[i], uv[i + 1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
    g.closePath();
  }
  function mapFill(g, f, uv, st) { mapPoly(g, f, uv); g.fillStyle = st; g.fill(); }
  function mapRect(g, f, u0, w0, u1, w1, st) { mapFill(g, f, [u0, w0, u1, w0, u1, w1, u0, w1], st); }
  function mapSeg(g, f, u0, w0, u1, w1, lw, st) { var a = f(u0, w0), b = f(u1, w1); seg(g, a[0], a[1], b[0], b[1], lw, st); }

  // 房间各面：o.back/left/right/ceil/floor = { col, t }；o.sideShade 侧墙压暗
  function shell(g, q, R, o) {
    o = o || {};
    var F = R.faces;
    function face(pts, f, sh) {
      if (!f) return;
      K.poly(g, pts); texFill(g, q, f.col, f.t, f.ox, f.oy);
      if (f.over) { K.poly(g, pts); texOver(g, q, f.over, 'multiply', f.overA || 0.35); }
      if (sh) { K.poly(g, pts); g.fillStyle = sh; g.fill(); }
    }
    face(F.ceil, o.ceil, K.lin(g, 0, 0, 0, R.by, [lo(0.5), lo(0.12)]));
    face(F.left, o.left || o.side, K.lin(g, 0, 0, R.bx, 0, [lo(o.sideL === undefined ? 0.35 : o.sideL), lo(0.04)]));
    face(F.right, o.right || o.side, K.lin(g, R.bx1, 0, W, 0, [lo(0.04), lo(o.sideR === undefined ? 0.35 : o.sideR)]));
    face(F.back, o.back, null);
    if (o.floor) {
      face(F.floor, o.floor, K.lin(g, 0, R.by1, 0, H, [[0, lo(0.4)], [0.35, lo(0.1)], [1, lo(0)]]));
    }
  }
  // 房间棱线的 AO
  function shellAO(g, q, R, a) {
    if (q.light < 1) return;
    a = a === undefined ? 0.4 : a;
    var bx = R.bx, by = R.by, bx1 = R.bx1, by1 = R.by1;
    K.ao(g, bx, by, bx1 - bx, by1 - by, 70, a * 0.8);
    var pL0 = R.p(bx, by1, 6), pR0 = R.p(bx1, by1, 6), cL = R.p(bx, by, 6), cR = R.p(bx1, by, 6);
    softLine(g, bx, by1, pL0[0], pL0[1], 26, a * 0.8); softLine(g, bx1, by1, pR0[0], pR0[1], 26, a * 0.8);
    softLine(g, bx, by, cL[0], cL[1], 30, a * 0.7); softLine(g, bx1, by, cR[0], cR[1], 30, a * 0.7);
    softLine(g, bx, by1, bx1, by1, 18, a);
  }
  // 侧墙上的水平带（墙裙 / 踢脚）
  function sideBand(g, q, R, side, v0, v1, col, t, sh) {
    var x0 = side === 'L' ? R.bx : R.bx1, x1 = side === 'L' ? -40 : W + 40;
    var pts = sideQuad(R, side, x0, x1, v0, v1);
    K.poly(g, pts); texFill(g, q, col, t);
    if (sh) { K.poly(g, pts); g.fillStyle = sh; g.fill(); }
    return pts;
  }

  /* ---------------- 地面 ---------------- */
  // 透视木地板：木板朝消失点汇聚，逐板仿射纹理
  function plankFloor(g, q, R, o) {
    o = o || {};
    var vx = R.vx, base = R.by1, dB = R.kN, pw = o.pw || 70, rnd = K.rng(o.seed || 7), t = o.t;
    K.poly(g, R.faces.floor); g.fillStyle = K.lin(g, 0, base, 0, H, [o.far || '#2c1e14', o.near || '#5a4028']); g.fill();
    var pat = null, N = 0;
    if (q.tex > 0 && t) { N = K.tileSize(q, t[2]); pat = g.createPattern(K.tex(t[0], t[1], N), 'repeat'); }
    var Lz = (o.len || 7) * pw / (o.f || 1200), zF = 1 / dB;
    for (var X = -pw * 12; X < W + pw * 12; X += pw) {
      var a0 = X, a1 = X + pw, f0 = vx + (a0 - vx) * dB, f1 = vx + (a1 - vx) * dB;
      if (f1 < -50 && a1 < R.bx) continue;
      if (f0 > W + 50 && a0 > R.bx1) continue;
      var pts = [a0, base, a1, base, f1, H, f0, H];
      g.save(); K.poly(g, R.faces.floor); g.clip();
      if (pat) {
        g.save(); K.poly(g, pts); g.clip();
        var wf = f1 - f0, bxx = f0 - a0, byy = H - base, rep = 2 + rnd() * 1.5;
        g.globalAlpha = o.ta || 0.9;
        g.transform(wf / N, 0, bxx / (N * rep), byy / (N * rep), a0, base);
        g.fillStyle = pat; g.fillRect(0, -N, N, N * (rep + 2));
        g.restore();
      }
      var tone = rnd.range(-1, 1);
      fillP(g, pts, tone > 0 ? warm(tone * 0.05) : lo(-tone * 0.14));
      if (q.model >= 1) {
        var z = 1 - rnd() * Lz;
        while (z > zF) {
          var d = 1 / z, y = R.fy(d), xa = vx + (a0 - vx) * d, xb = vx + (a1 - vx) * d;
          rect(g, xa, y - 0.8 * d, xb - xa, 1.3 * d, lo(0.45));
          z -= Lz * (0.8 + rnd() * 0.4);
        }
      }
      fillP(g, [a0 - 0.6, base, a0 + 0.6, base, f0 + 0.6 * dB, H, f0 - 0.6 * dB, H], lo(0.5));
      g.restore();
    }
    K.poly(g, R.faces.floor); g.fillStyle = K.lin(g, 0, base, 0, H, [[0, lo(0.4)], [0.3, lo(0.1)], [1, lo(0)]]); g.fill();
  }
  // 透视水泥地：按深度分条贴图 + 伸缩缝
  function slabFloor(g, q, R, o) {
    o = o || {};
    var F = R.faces.floor;
    K.poly(g, F); g.fillStyle = K.lin(g, 0, R.by1, 0, H, [o.far || '#3a3a3e', o.near || '#6a6a6e']); g.fill();
    if (q.tex > 0 && o.t) {
      var N = K.tileSize(q, o.t[2]), pat = g.createPattern(K.tex(o.t[0], o.t[1], N), 'repeat');
      g.save(); K.poly(g, F); g.clip();
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = o.ta || 0.8;
      var bands = M(q, 4, 8, 12);
      for (var i = 0; i < bands; i++) {
        var d0 = 1 + (R.kN - 1) * Math.pow(i / bands, 1.5), d1 = 1 + (R.kN - 1) * Math.pow((i + 1) / bands, 1.5);
        var y0 = R.fy(d0), y1 = R.fy(d1), sc = (d0 + d1) / 2;
        g.save(); g.beginPath(); g.rect(0, y0, W, y1 - y0 + 1); g.clip();
        g.translate(R.vx, y0); g.scale(sc * o.t[2] / N, sc * o.t[2] / N * 0.42);
        g.fillStyle = pat; g.fillRect(-W / sc * 2, -10, W / sc * 4, (y1 - y0) / (sc * o.t[2] / N * 0.42) + 20);
        g.restore();
      }
      g.restore();
    }
    if (o.joints && q.model >= 1) {
      g.save(); K.poly(g, F); g.clip();
      var js = o.joints;
      for (var X = R.bx - js * 6; X <= R.bx1 + js * 6; X += js) { var a = R.fp(X, 1), b = R.fp(X, 8); seg(g, a[0], a[1], b[0], b[1], 1.6, lo(0.35)); }
      for (var z = 1; z > 1 / R.kN; z -= js / 1100) { var kk = 1 / z, y = R.fy(kk); seg(g, 0, y, W, y, 1.2 * kk, lo(0.3)); }
      g.restore();
    }
    K.poly(g, F); g.fillStyle = K.lin(g, 0, R.by1, 0, H, [[0, lo(0.42)], [0.3, lo(0.12)], [1, lo(0)]]); g.fill();
  }
  // 侧墙砖缝（透视）：rows 行，vs 竖缝间距（屏幕 x 按深度缩放）
  function brickSide(g, q, R, side, v0, v1, rows, a) {
    if (q.model < 1) return;
    var x0 = side === 'L' ? R.bx : R.bx1, x1 = side === 'L' ? 0 : W, f = side === 'L' ? R.wL : R.wR;
    a = a || 0.4;
    for (var r = 0; r <= rows; r++) {
      var v = lerp(v0, v1, r / rows), p0 = f(x0, v), p1 = f(x1, v);
      seg(g, p0[0], p0[1], p1[0], p1[1], 2, lo(a));
    }
    // 竖缝：在深度上按 1/k 均匀
    var k0 = 1, kEnd = side === 'L' ? R.kL(x1) : R.kR(x1), step = 0.055;
    for (var r2 = 0; r2 < rows; r2++) {
      var off = (r2 % 2) * step * 0.5;
      for (var z = 1 - off; z > 1 / kEnd; z -= step) {
        var k = 1 / z, x = side === 'L' ? R.vx + (R.bx - R.vx) * k : R.vx + (R.bx1 - R.vx) * k;
        var pa = f(x, lerp(v0, v1, r2 / rows)), pb = f(x, lerp(v0, v1, (r2 + 1) / rows));
        seg(g, pa[0], pa[1], pb[0], pb[1], 1.6, lo(a * 0.9));
      }
    }
    void k0;
  }

  /* ---------------- 光照 ---------------- */
  // 低分辨率光照贴图 → multiply
  //   {x,y,r,ry,c,i,fall,q}  椭圆光   {pts,c,i,fx0,fy0,fx1,fy1,q}  多边形   {lin:[..],stops,q}  整屏渐变   {dark:pts, a}  遮光
  function lightMap(g, q, amb, list) {
    var f = q.light >= 2 ? 0.25 : q.light === 1 ? 0.2 : 0.125;
    var lw = Math.max(32, Math.round(W * q.s * f)), lh = Math.max(18, Math.round(H * q.s * f));
    var c = K.canvas(lw, lh), x = c.getContext('2d');
    x.setTransform(lw / W, 0, 0, lh / H, 0, 0);
    x.fillStyle = K.mix(amb, '#ffffff', 0.07); x.fillRect(0, 0, W, H);
    for (var i = 0; i < list.length; i++) {
      var L = list[i];
      if ((L.q || 0) > q.light) continue;
      if (L.dark) { x.globalCompositeOperation = 'source-over'; K.poly(x, L.dark); x.fillStyle = K.rgba(amb, L.a || 0.5); x.fill(); continue; }
      x.globalCompositeOperation = 'lighter';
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
    K.vignette(g, W, H, o.vig === undefined ? 0.55 : o.vig, o.inner || 0.42);
    if (o.tint && q.light >= 1) { g.save(); g.globalCompositeOperation = 'multiply'; rect(g, 0, 0, W, H, o.tint); g.restore(); }
    if (q.tex >= 2 && o.grain !== false) {
      g.save(); g.globalCompositeOperation = 'overlay'; g.beginPath(); g.rect(0, 0, W, H);
      texFill(g, q, '#808080', TX.grain, 0, 0, 1, 1, 0.06); g.restore();
    }
  }
  // 地面上的光反射（抛光地板 / 水面）
  function floorSheen(g, q, R, x, w, c, a, y1) {
    if (q.light < 2) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    var y0 = R.by1 + 2, yy = y1 || H, xa = R.vx + (x - R.vx) * ((yy - R.vy) / (R.by1 - R.vy));
    K.poly(g, [x - w / 2, y0, x + w / 2, y0, xa + w * 0.9, yy, xa - w * 0.9, yy]);
    g.fillStyle = K.lin(g, 0, y0, 0, yy, [[0, K.rgba(c, a)], [0.5, K.rgba(c, a * 0.35)], [1, K.rgba(c, 0)]]); g.fill();
    g.restore();
  }

  /* ================================================================
   * 材质预设（参数固定以共享缓存）
   * ================================================================ */
  var TX = {
    wallW:   ['plaster', { c1: '#b8bcb8', c2: '#d2d6d2', seed: 4401, stain: 0.3 }, 320],        // 冷白灰泥
    wallG:   ['plaster', { c1: '#8a948e', c2: '#a2aca4', seed: 4402, stain: 0.4 }, 300],        // 灰绿油漆墙裙
    wallC:   ['plaster', { c1: '#b2aa9a', c2: '#c8c0ae', seed: 4403, stain: 0.35 }, 320],        // 米色灰泥（教诲室 / 教诲堂）
    wallD:   ['plaster', { c1: '#6e6c66', c2: '#8a8882', seed: 4404, stain: 0.6 }, 300],         // 潮湿脏灰
    conc:    ['noise', { c1: '#56575a', c2: '#808184', scale: 7, oct: 5, seed: 4405, contrast: 1.35 }, 260],
    concD:   ['noise', { c1: '#3a3c3e', c2: '#64666a', scale: 6, oct: 5, seed: 4406, contrast: 1.5 }, 260],
    concF:   ['noise', { c1: '#5a5c5e', c2: '#8e9092', scale: 9, oct: 4, seed: 4407, contrast: 1.2 }, 200],
    brick:   ['brick', { c1: '#4e2a22', c2: '#7e4434', mortar: '#2e2622', seed: 4408 }, 260],
    floorW:  ['wood', { c1: '#4a3220', c2: '#7a5636', gap: '#4a3220', planks: 1, dir: 'v', seed: 4409, ring: 2.4 }, 128],
    floorC:  ['wood', { c1: '#5c4a3a', c2: '#8a7258', gap: '#5c4a3a', planks: 1, dir: 'v', seed: 4410, ring: 2.2 }, 128],  // 浅色清漆地板
    teak:    ['wood', { c1: '#2a160c', c2: '#5a341c', gap: '#2a160c', planks: 1, dir: 'v', seed: 4411, ring: 3 }, 160],
    teakH:   ['wood', { c1: '#2a160c', c2: '#5a341c', gap: '#2a160c', planks: 1, dir: 'h', seed: 4412, ring: 3 }, 160],
    oakH:    ['wood', { c1: '#5a4026', c2: '#8a6a44', gap: '#5a4026', planks: 1, dir: 'h', seed: 4413, ring: 2.4 }, 160],
    oak:     ['wood', { c1: '#5a4026', c2: '#8a6a44', gap: '#5a4026', planks: 1, dir: 'v', seed: 4414, ring: 2.4 }, 160],
    hinoki:  ['wood', { c1: '#b4a284', c2: '#ded0b2', gap: '#b4a284', planks: 1, dir: 'h', seed: 4415, ring: 1.6 }, 200],  // 白木
    panel:   ['wood', { c1: '#3a2616', c2: '#64442a', gap: '#1a1008', planks: 5, dir: 'v', seed: 4416, ring: 2.6 }, 240],  // 护墙板
    steel:   ['metal', { c1: '#5c6268', c2: '#a4aab0', seed: 4417 }, 160],
    steelV:  ['metal', { c1: '#5c6268', c2: '#a4aab0', seed: 4418, dir: 'v' }, 160],
    paintG:  ['metal', { c1: '#3e4a44', c2: '#5e6c64', seed: 4419, dir: 'v' }, 200],          // 刷绿漆的铁
    paintD:  ['metal', { c1: '#2c3230', c2: '#4a524e', seed: 4420, dir: 'v' }, 200],
    rust:    ['rock', { c1: '#3a2216', c2: '#8a5634', seed: 4421 }, 200],
    blueF:   ['fabric', { c1: '#1a2a48', c2: '#2c426a', threads: 44, seed: 4422 }, 80],
    navyF:   ['fabric', { c1: '#101626', c2: '#1e2840', threads: 40, seed: 4423 }, 80],
    wine:    ['fabric', { c1: '#24100e', c2: '#3e1c18', threads: 40, seed: 4424 }, 80],
    rug:     ['carpet', { c1: '#2a1a14', c2: '#3c2820', c3: 'rgba(170,140,90,0.25)', seed: 4425 }, 150],
    paper:   ['paper', { c1: '#d4ccb8', c2: '#eee8d8', seed: 4426 }, 120],
    mottle:  ['noise', { c1: '#606060', c2: '#ffffff', scale: 4, oct: 4, seed: 4427, contrast: 1.5 }, 360],
    stain:   ['noise', { c1: '#7a7468', c2: '#ffffff', scale: 3, oct: 5, seed: 4428, contrast: 2.2 }, 420],
    lino:    ['noise', { c1: '#3a4642', c2: '#55625c', scale: 10, oct: 3, seed: 4429, contrast: 1.1 }, 200],
    straw:   ['fabric', { c1: '#4a463c', c2: '#6e685a', threads: 30, seed: 4431 }, 90],   // 草垫
    grain:   ['noise', { c1: '#000000', c2: '#ffffff', scale: 32, oct: 2, seed: 4430, contrast: 1.2 }, 96]
  };

  /* ================================================================
   * 共用物件
   * ================================================================ */
  // 绳子：沿折线画出拧绞的麻绳。pts 为密集折线 [x,y,...]
  function rope(g, q, pts, w, col) {
    col = col || '#a8966e';
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    function path() { g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); }
    path(); stroke(g, w + 2, K.shade(col, -0.65));
    path(); stroke(g, w, K.shade(col, -0.12));
    path(); g.save(); g.translate(KX <= 0 ? -w * 0.18 : w * 0.18, 0); stroke(g, w * 0.36, K.shade(col, 0.18)); g.restore();
    if (q.model >= 1) {
      // 拧绞纹：沿线等距的斜纹
      var acc = 0, step = w * 0.85;
      for (var j = 2; j < pts.length; j += 2) {
        var x0 = pts[j - 2], y0 = pts[j - 1], x1 = pts[j], y1 = pts[j + 1], dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy) || 1;
        var tx = dx / L, ty = dy / L, nx = -ty, ny = tx;
        for (var d = (step - acc); d < L; d += step) {
          var cx = x0 + tx * d, cy = y0 + ty * d, h2 = w * 0.48;
          seg(g, cx - nx * h2 - tx * w * 0.32, cy - ny * h2 - ty * w * 0.32, cx + nx * h2 + tx * w * 0.32, cy + ny * h2 + ty * w * 0.32, Math.max(0.8, w * 0.14), lo(0.38));
        }
        acc = (acc + L) % step;
      }
    }
    g.restore();
  }
  // 绳圈（展示用旧绳）：上端 (x,y0) 直垂到 y1 处的绕结，下接一个窄窄的圈
  function noose(g, q, x, y0, y1, w, loopW, loopH, sway) {
    sway = sway || 0;
    var pts = [], n = 24, i;
    for (i = 0; i <= n; i++) { var t = i / n; pts.push(x + sway * t * t, lerp(y0, y1, t)); }
    rope(g, q, pts, w);
    var kx = x + sway, kh = w * 6.2;
    // 绕结：一圈圈的缠绕
    var turns = M(q, 4, 6, 8);
    for (i = 0; i < turns; i++) {
      var ty = y1 + i * kh / turns;
      K.rr(g, kx - w * 0.95, ty, w * 1.9, kh / turns + 1, w * 0.5);
      g.fillStyle = K.lin(g, kx - w, 0, kx + w, 0, ['#4a3e2a', '#b8a67c', '#8a7854', '#3a301e']); g.fill();
      seg(g, kx - w * 0.9, ty + 0.5, kx + w * 0.9, ty + kh / turns * 0.6, 1, lo(0.35));
    }
    // 绳圈
    var top = y1 + kh, lp = [];
    for (i = 0; i <= 40; i++) {
      var a = i / 40 * TAU, s = Math.sin(a), c = Math.cos(a);
      // 泪滴形：上窄下圆
      var yy = top + (1 - c) * 0.5 * loopH, xx = kx + s * loopW * 0.5 * Math.pow((1 - c) * 0.5, 0.55);
      lp.push(xx, yy);
    }
    rope(g, q, lp, w * 0.9);
    return { x: kx, top: top, bottom: top + loopH };
  }
  // 冷白日光灯（吸顶）：x,y 中心，w 长
  function fluoLamp(g, q, x, y, w, o) {
    o = o || {};
    var h = o.h || 22;
    rect(g, x - w / 2 - 10, y - h / 2 - 6, w + 20, h + 10, o.box || '#c8ccd0');
    rect(g, x - w / 2 - 10, y + h / 2 + 2, w + 20, 3, lo(0.3));
    g.fillStyle = K.lin(g, 0, y - h / 2, 0, y + h / 2, o.off ? ['#a8acb0', '#c8ccd0', '#9a9ea2'] : ['#e8f4ff', '#ffffff', '#d4e6f4']);
    K.rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    return { x: x, y: y, w: w, h: h };
  }
  function fluoGlow(g, q, F, a, col) {
    if (q.light < 1) return;
    col = col || '#dcecff';
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(F.x, F.y); g.scale(1, 0.38);
    g.fillStyle = K.rad(g, 0, 0, 0, F.w * 0.9, [[0, K.rgba(col, a)], [0.4, K.rgba(col, a * 0.3)], [1, K.rgba(col, 0)]]);
    g.fillRect(-F.w, -F.w, F.w * 2, F.w * 2); g.restore();
  }
  // 裸灯泡（可带铁丝灯笼罩）
  function bareBulb(g, q, x, y, o) {
    o = o || {};
    var r = o.r || 12;
    if (o.cord !== false) seg(g, x, o.top === undefined ? 0 : o.top, x, y - r - 6, 2, '#141416');
    g.fillStyle = metalGrad(g, x - r * 0.6, 0, x + r * 0.6, 0, '#4a4a4e'); K.rr(g, x - r * 0.6, y - r - 8, r * 1.2, r, 2); g.fill();
    g.fillStyle = K.rad(g, x - r * 0.25, y, 1, r * 1.1, o.off ? ['#e8e8e0', '#a8a8a0', '#6a6a64'] : [o.c0 || '#fffbe8', o.c1 || '#ffe0a0', o.c2 || '#c89050']);
    K.ellipse(g, x, y + r * 0.3, r * 0.85, r * 1.05); g.fill();
    if (o.cage) {
      g.save(); g.lineWidth = 2; g.strokeStyle = '#1e1e20';
      for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y - r - 4); g.quadraticCurveTo(x + i * r * 0.75, y + r * 0.2, x + i * r * 0.2, y + r * 1.6); g.stroke(); }
      K.ellipse(g, x, y + r * 0.4, r * 1.1, r * 0.3); g.stroke();
      g.restore();
    }
    return { x: x, y: y + r * 0.3, r: r };
  }
  function bulbGlow(g, q, B, r, a, col) {
    col = col || '#ffc878';
    if (q.light >= 1) K.glow(g, B.x, B.y, r, col, a);
    glowOn(g, function () { g.fillStyle = K.rad(g, B.x, B.y, 1, B.r * 2.4, ['rgba(255,252,236,0.95)', K.rgba(col, 0)]); g.fillRect(B.x - B.r * 2.4, B.y - B.r * 2.4, B.r * 4.8, B.r * 4.8); });
  }
  // 乳白玻璃碗形吸顶灯 / 吊灯
  function bowlLamp(g, q, x, y, r, o) {
    o = o || {};
    if (o.cord) { seg(g, x, o.top || 0, x, y - r * 0.5, 2.5, '#1a1a1c'); rect(g, x - 8, y - r * 0.5 - 6, 16, 10, '#2a2a2c'); }
    g.beginPath(); g.moveTo(x - r, y - r * 0.18); g.quadraticCurveTo(x - r, y + r * 0.55, x, y + r * 0.6); g.quadraticCurveTo(x + r, y + r * 0.55, x + r, y - r * 0.18); g.closePath();
    g.fillStyle = K.rad(g, x - r * 0.2, y + r * 0.1, r * 0.1, r * 1.1, o.off ? ['#c8c6c0', '#9a9892', '#6a6862'] : ['#fffcf0', '#f2e8d0', '#c8b898']); g.fill();
    rect(g, x - r - 2, y - r * 0.24, r * 2 + 4, r * 0.12, o.rim || '#8a7a5a');
    return { x: x, y: y + r * 0.2, r: r };
  }
  // 正面铁门：o { col, slot:{y,w,h}, bolt:{y}, peep, num, frame, rust, open }
  function ironDoor(g, q, x, y, w, h, o) {
    o = o || {};
    var col = o.col || '#46524c', rnd = K.rng(o.seed || 71);
    // 门框（钢）
    var fw = o.fw || 18;
    rect(g, x - fw, y - fw, w + fw * 2, h + fw, o.frame || '#2a2e2c');
    bevel(g, x - fw, y - fw, w + fw * 2, h + fw, 5, 0.14, 0.5);
    // 门扇
    g.beginPath(); g.rect(x, y, w, h); texFill(g, q, col, o.t || TX.paintG);
    if (o.tint) { g.save(); g.globalCompositeOperation = 'multiply'; rect(g, x, y, w, h, o.tint); g.restore(); }
    g.fillStyle = K.lin(g, x, 0, x + w, 0, [hi(0.07), lo(0.04), lo(0.26)]); g.fillRect(x, y, w, h);
    // 掉漆斑与锈迹
    if (q.model >= 1) {
      for (var i = 0; i < M(q, 0, 8, 16); i++) {
        var px = x + rnd() * w, py = y + rnd() * h, pr = 3 + rnd() * 10;
        ell(g, px, py, pr, pr * (0.5 + rnd() * 0.5), K.rgba('#5a3a22', 0.35 + rnd() * 0.3));
        ell(g, px - pr * 0.2, py - pr * 0.2, pr * 0.5, pr * 0.3, K.rgba('#2a1a10', 0.3));
      }
      if (o.rust !== false) for (var r2 = 0; r2 < M(q, 0, 4, 7); r2++) {
        var rx = x + 20 + rnd() * (w - 40), ry = y + h * (0.2 + rnd() * 0.5), rl = 40 + rnd() * 120;
        g.fillStyle = K.lin(g, 0, ry, 0, ry + rl, [K.rgba('#7a4a26', 0.4), K.rgba('#7a4a26', 0)]); g.fillRect(rx, ry, 2 + rnd() * 4, rl);
      }
    }
    // 框边与铆钉
    bevel(g, x, y, w, h, 6, 0.12, 0.4);
    if (q.model >= 1) {
      var nr = Math.round(h / 60);
      for (var j = 0; j <= nr; j++) { rivet(g, x + 12, y + 14 + j * (h - 28) / nr, 3.5); rivet(g, x + w - 12, y + 14 + j * (h - 28) / nr, 3.5); }
      for (var j2 = 1; j2 < Math.round(w / 50); j2++) { rivet(g, x + j2 * w / Math.round(w / 50), y + 12, 3.5); rivet(g, x + j2 * w / Math.round(w / 50), y + h - 12, 3.5); }
      // 横向加强筋
      rect(g, x + 8, y + h * 0.36, w - 16, 10, lo(0.18)); rect(g, x + 8, y + h * 0.36, w - 16, 2, hi(0.1));
      rect(g, x + 8, y + h * 0.7, w - 16, 10, lo(0.18)); rect(g, x + 8, y + h * 0.7, w - 16, 2, hi(0.1));
    }
    // 铰链（左）
    for (var hg = 0; hg < 3; hg++) { var hy = y + h * (0.12 + hg * 0.38); g.fillStyle = cylGrad(g, x - fw + 2, 14, '#3a3e3c'); g.fillRect(x - fw + 2, hy, 14, 46); }
    var R = { x: x, y: y, w: w, h: h };
    // 窥视孔
    if (o.peep !== false) {
      var pxc = x + w / 2, pyc = y + h * (o.peepY || 0.24);
      circle(g, pxc, pyc, 16, '#2a2e2c'); circle(g, pxc, pyc, 11, '#0e100f');
      fillP(g, [pxc - 13, pyc - 14, pxc + 13, pyc - 14, pxc + 10, pyc + 2, pxc - 10, pyc + 2], K.shade(col, -0.25));
      rivet(g, pxc, pyc - 12, 3);
      R.peep = [pxc, pyc];
    }
    // 番号牌
    if (o.num) {
      var nx = x + w / 2 - 30, ny = y + 26;
      rect(g, nx, ny, 60, 30, '#e4e0d4'); rect(g, nx, ny, 60, 30, lo(0.05)); rect(g, nx, ny + 28, 60, 2, lo(0.3));
      txt(g, o.num, nx + 30, ny + 15, 18, '#1e1e1e', { weight: 'bold', font: '"Hiragino Sans","Noto Sans CJK SC",sans-serif' });
    }
    // 送饭口
    if (o.slot) {
      var sw = o.slot.w || 96, sh = o.slot.h || 48, sx = x + (w - sw) / 2, sy = o.slot.y || (y + h * 0.5);
      rect(g, sx - 8, sy - 8, sw + 16, sh + 16, K.shade(col, -0.3));
      rect(g, sx, sy, sw, sh, '#0c0e0d');
      g.beginPath(); g.rect(sx + 2, sy + 2, sw - 4, sh - 4); texFill(g, q, K.shade(col, 0.05), o.t || TX.paintG);
      g.fillStyle = K.lin(g, 0, sy, 0, sy + sh, [hi(0.12), lo(0.3)]); g.fillRect(sx + 2, sy + 2, sw - 4, sh - 4);
      rect(g, sx + sw / 2 - 12, sy + sh - 12, 24, 6, '#1a1c1b');
      rivet(g, sx + 8, sy + 8, 2.5); rivet(g, sx + sw - 8, sy + 8, 2.5);
      R.slot = [sx, sy, sw, sh];
    }
    // 门闩（走廊一侧的粗铁闩）
    if (o.bolt) {
      var by = o.bolt.y || (y + h * 0.42), bl = o.bolt.l || w * 0.72, bx0 = o.bolt.x || (x + w * 0.12);
      // 门上的两个闩座 + 墙上的闩槽
      for (var st = 0; st < 2; st++) { var sx2 = bx0 + 20 + st * (bl * 0.45); rect(g, sx2, by - 16, 26, 32, '#1e2220'); rect(g, sx2, by - 16, 26, 3, hi(0.14)); rivet(g, sx2 + 6, by - 9, 2.5); rivet(g, sx2 + 20, by + 9, 2.5); }
      var rx2 = x + w + fw + 4;
      rect(g, rx2 - 6, by - 18, 30, 36, '#1e2220');
      g.fillStyle = vcylGrad(g, by - 9, 18, '#5a5e5c'); g.fillRect(bx0, by - 9, (o.bolt.open ? bl * 0.7 : bl + (rx2 - bx0 - bl) + 18), 18);
      var hx = bx0 + bl * 0.55; rect(g, hx - 5, by - 34, 10, 26, '#3e4240'); circle(g, hx, by - 36, 7, '#4a4e4c');
      R.bolt = [bx0, by];
    }
    // 门下缝
    rect(g, x, y + h - 3, w, 3, o.gap || '#060807');
    if (q.light >= 1) K.ao(g, x - fw, y - fw, w + fw * 2, h + fw, 20, 0.3, 'tlr');
    return R;
  }
  // 白木椅（侧面），face: 1 面朝右，-1 面朝左
  function chairSide(g, q, x, by, s, face, col) {
    col = col || '#4a3220';
    var seatY = by - 116 * s, d = 120 * s, bk = x - face * d * 0.5, fr = x + face * d * 0.5;
    if (q.light >= 1) K.contact(g, x, by + 2, d * 0.7, 10 * s, 0.55);
    // 后腿与靠背
    var lw = 9 * s;
    g.fillStyle = cylGrad(g, bk - lw / 2, lw, col); g.fillRect(bk - lw / 2, by - 300 * s, lw, 300 * s);
    g.fillStyle = cylGrad(g, fr - lw / 2, lw, col); g.fillRect(fr - lw / 2, seatY, lw, 116 * s);
    // 远侧腿（错开一点，暗）
    rect(g, bk + face * 10 * s - lw / 2, seatY + 6 * s, lw * 0.8, 110 * s, K.shade(col, -0.45));
    rect(g, fr + face * 10 * s - lw / 2, seatY + 6 * s, lw * 0.8, 110 * s, K.shade(col, -0.45));
    // 横撑
    rect(g, Math.min(bk, fr), by - 40 * s, d, 6 * s, K.shade(col, -0.2));
    // 座面（含坐垫）
    var sx0 = Math.min(bk, fr) - 6 * s;
    g.beginPath(); g.rect(sx0, seatY - 12 * s, d + 12 * s, 16 * s); texFill(g, q, col, TX.oakH);
    rect(g, sx0, seatY - 12 * s, d + 12 * s, 3 * s, hi(0.18)); rect(g, sx0, seatY + 2 * s, d + 12 * s, 3 * s, lo(0.4));
    K.rr(g, sx0 + 6 * s, seatY - 26 * s, d, 16 * s, 7 * s); g.fillStyle = K.lin(g, 0, seatY - 26 * s, 0, seatY - 10 * s, ['#4a5a6e', '#2a3444']); g.fill();
    // 靠背（两根横档）
    for (var i = 0; i < 2; i++) {
      var yy = by - (290 - i * 70) * s;
      g.save(); g.translate(bk, yy); g.rotate(-face * 0.06);
      g.beginPath(); g.rect(-6 * s, 0, 14 * s, 44 * s - i * 10 * s); texFill(g, q, col, TX.oak); g.restore();
    }
    return { seatY: seatY };
  }
  // 透视椅子（单点透视下的真透视）：Xc 后墙坐标中心，kc 深度，face 1 面朝右 / -1 面朝左
  function chairP(g, q, R, Xc, kc, face, o) {
    o = o || {};
    var col = o.col || '#4a3220', cush = o.cush || '#34445a', U = o.u || 1;
    var hw = 50 * U, dz = 0.045 * U, z = 1 / kc, kF = 1 / (z - dz), kB = 1 / (z + dz);
    var sh = 100 * U, bt = 210 * U, base = R.by1;
    function P(X, h, k) { return R.p(X, base - h, k); }
    var xb = Xc - face * hw, xf = Xc + face * hw;      // xb 靠背所在一侧
    if (q.light >= 1) { var c0 = P(Xc, 0, kc); K.contact(g, c0[0], c0[1], 90 * kc * U, 16 * kc * U, 0.55); }
    function leg(X, k, top, dark) {
      var a = P(X, top, k), b = P(X, 0, k), w = 8 * k * U;
      g.fillStyle = cylGrad(g, a[0] - w / 2, w, dark ? K.shade(col, -0.4) : col); g.fillRect(a[0] - w / 2, a[1], w, b[1] - a[1]);
    }
    // 远侧腿（kB）
    leg(xf, kB, sh, true); leg(xb, kB, bt, true);
    // 横撑
    var s0 = P(xb, 26 * U, kB), s1 = P(xf, 26 * U, kB); seg(g, s0[0], s0[1], s1[0], s1[1], 4 * kc * U, K.shade(col, -0.45));
    // 靠背板（与侧墙平行的竖面）
    var b0 = P(xb, bt - 6 * U, kB), b1 = P(xb, bt - 6 * U, kF), b2 = P(xb, bt - 62 * U, kF), b3 = P(xb, bt - 62 * U, kB);
    K.poly(g, [b0[0], b0[1], b1[0], b1[1], b2[0], b2[1], b3[0], b3[1]]); texFill(g, q, col, TX.oakH);
    fillP(g, [b0[0], b0[1], b1[0], b1[1], b2[0], b2[1], b3[0], b3[1]], (face > 0) === (Xc < R.vx) ? warm(0.06) : lo(0.3));
    var m0 = P(xb, bt - 110 * U, kB), m1 = P(xb, bt - 110 * U, kF), m2 = P(xb, bt - 128 * U, kF), m3 = P(xb, bt - 128 * U, kB);
    fillP(g, [m0[0], m0[1], m1[0], m1[1], m2[0], m2[1], m3[0], m3[1]], K.shade(col, -0.15));
    // 座面
    var t0 = P(xb, sh, kB), t1 = P(xf, sh, kB), t2 = P(xf, sh, kF), t3 = P(xb, sh, kF);
    var seat = [t0[0], t0[1], t1[0], t1[1], t2[0], t2[1], t3[0], t3[1]];
    K.poly(g, seat); texFill(g, q, col, TX.oakH); fillP(g, seat, warm(0.08));
    var e0 = P(xb, sh - 12 * U, kF), e1 = P(xf, sh - 12 * U, kF);
    fillP(g, [t3[0], t3[1], t2[0], t2[1], e1[0], e1[1], e0[0], e0[1]], K.shade(col, -0.25));
    // 侧裙（朝向画面中央的一侧）
    var sideX = (Xc < R.vx) ? Math.max(xb, xf) : Math.min(xb, xf);
    var r0 = P(sideX, sh, kB), r1 = P(sideX, sh, kF), r2 = P(sideX, sh - 12 * U, kF), r3 = P(sideX, sh - 12 * U, kB);
    fillP(g, [r0[0], r0[1], r1[0], r1[1], r2[0], r2[1], r3[0], r3[1]], K.shade(col, -0.35));
    // 坐垫
    var ci = function (X, k) { return P(X, sh + 10 * U, k); };
    var kI0 = 1 / (z + dz * 0.8), kI1 = 1 / (z - dz * 0.8), xi0 = xb + face * 8 * U, xi1 = xf - face * 6 * U;
    var u0 = ci(xi0, kI0), u1 = ci(xi1, kI0), u2 = ci(xi1, kI1), u3 = ci(xi0, kI1), d2 = P(xi1, sh, kI1), d3 = P(xi0, sh, kI1);
    fillP(g, [u3[0], u3[1], u2[0], u2[1], d2[0], d2[1], d3[0], d3[1]], K.shade(cush, -0.35));
    K.poly(g, [u0[0], u0[1], u1[0], u1[1], u2[0], u2[1], u3[0], u3[1]]); g.fillStyle = K.lin(g, 0, u0[1], 0, u3[1], [K.shade(cush, -0.1), K.shade(cush, 0.12)]); g.fill();
    // 近侧腿（kF）与靠背立柱
    leg(xf, kF, sh - 4 * U, false); leg(xb, kF, bt, false);
    var tp = P(xb, bt, kF); circle(g, tp[0], tp[1], 5 * kF * U, K.shade(col, 0.1));
    return { seat: P(Xc, sh, kc) };
  }
  // 线香烟（加色细烟）
  function smoke(g, q, x, y, h, a, seed) {
    if (q.light < 1) return;
    var r = K.rng(seed || 5);
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (var i = 0; i < 2; i++) {
      g.strokeStyle = 'rgba(220,222,230,' + (a * (1 - i * 0.4)) + ')'; g.lineWidth = 1.6 + i * 3;
      g.beginPath(); g.moveTo(x, y);
      var px = x, py = y;
      for (var k = 0; k < 5; k++) { var nx = px + r.range(-10, 10) * (1 + k * 0.4), ny = py - h / 5; g.quadraticCurveTo(px + r.range(-14, 14), py - h / 10, nx, ny); px = nx; py = ny; }
      g.stroke();
    }
    g.restore();
  }
  // 白菊花束（供花）
  function chrysanthemums(g, q, cx, by, s, seed) {
    var r = K.rng(seed || 9), n = M(q, 4, 7, 10);
    for (var i = 0; i < n; i++) {
      var a = -PI / 2 + r.range(-0.6, 0.6), L = (80 + r() * 60) * s, ex = cx + Math.cos(a) * L * 0.5, ey = by + Math.sin(a) * L;
      seg(g, cx, by, ex, ey, 2 * s, '#3a5030');
      if (q.model >= 1) ell(g, (cx + ex) / 2 + 6 * s, (by + ey) / 2, 8 * s, 3 * s, '#4a6a3a');
      var fr = (11 + r() * 5) * s;
      circle(g, ex, ey, fr, '#c8c4b4'); circle(g, ex - fr * 0.15, ey - fr * 0.2, fr * 0.8, '#ece8dc');
      if (q.model >= 1) for (var p = 0; p < 8; p++) { var pa = p / 8 * TAU; seg(g, ex, ey, ex + Math.cos(pa) * fr * 0.9, ey + Math.sin(pa) * fr * 0.9, 1, 'rgba(150,140,120,0.5)'); }
      circle(g, ex, ey, fr * 0.28, '#d8d0a0');
    }
  }
  // 小烛台 + 蜡烛（lit）
  function candle(g, q, x, by, h, lit) {
    g.fillStyle = brassGrad(g, x - 16, 0, x + 16, 0); K.rr(g, x - 16, by - 8, 32, 8, 3); g.fill();
    rect(g, x - 4, by - 30, 8, 24, '#8a6a2a'); ell(g, x, by - 30, 12, 4, '#c8a050');
    g.fillStyle = K.lin(g, x - 5, 0, x + 5, 0, ['#c8c0b0', '#f4f0e8', '#bcb4a4']); g.fillRect(x - 5, by - 30 - h, 10, h);
    seg(g, x, by - 30 - h, x, by - 34 - h, 1.2, '#222');
    if (lit) K.flame(g, q, x, by - 33 - h, 16, { glow: 4, a: 0.35 });
    return { x: x, y: by - 40 - h };
  }
  // 香炉（三足铜炉）+ 线香
  function censer(g, q, cx, by, s, sticks) {
    var w = 90 * s, h = 50 * s;
    if (q.light >= 1) K.contact(g, cx, by, w * 0.7, 6 * s, 0.5);
    for (var l = -1; l <= 1; l += 2) { g.fillStyle = brassGrad(g, cx + l * w * 0.32 - 6 * s, 0, cx + l * w * 0.32 + 6 * s, 0); K.rr(g, cx + l * w * 0.32 - 6 * s, by - 14 * s, 12 * s, 14 * s, 3); g.fill(); }
    g.beginPath(); g.moveTo(cx - w / 2, by - h); g.quadraticCurveTo(cx - w / 2, by - 10 * s, cx, by - 10 * s); g.quadraticCurveTo(cx + w / 2, by - 10 * s, cx + w / 2, by - h); g.closePath();
    g.fillStyle = K.lin(g, cx - w / 2, 0, cx + w / 2, 0, ['#2a1e0c', '#7a5a24', '#d8b468', '#8a6a2a', '#2a1c08']); g.fill();
    ell(g, cx, by - h, w / 2, 9 * s, '#3a2a10'); ell(g, cx, by - h + 1, w / 2 - 5 * s, 6 * s, '#8a8478');   // 香灰
    for (var e = -1; e <= 1; e += 2) { g.beginPath(); g.arc(cx + e * (w / 2 + 3 * s), by - h + 10 * s, 7 * s, 0, TAU); stroke(g, 3 * s, '#8a6a2a'); }
    var tips = [];
    for (var i = 0; i < (sticks || 0); i++) {
      var sx = cx + (i - (sticks - 1) / 2) * 9 * s, top = by - h - (70 + (i % 2) * 8) * s, lean = (i - (sticks - 1) / 2) * 3 * s;
      seg(g, sx, by - h, sx + lean, top, 2 * s, '#5a4a2a');
      circle(g, sx + lean, top, 2.4 * s, '#ff6a2a');
      tips.push([sx + lean, top]);
    }
    return { x: cx, y: by - h, tips: tips };
  }
  function emberGlow(g, q, tips) {
    for (var i = 0; i < tips.length; i++) {
      if (q.light >= 1) K.glow(g, tips[i][0], tips[i][1], 18, '#ff7030', 0.5);
      glowOn(g, function () { circle(g, tips[i][0], tips[i][1], 2.2, 'rgba(255,220,160,0.9)'); });
    }
  }
  // 坐佛（金色，带光背）
  function buddha(g, q, cx, by, s) {
    var gold = function (x0, x1) { return K.lin(g, x0, 0, x1, 0, ['#5a3a10', '#b8862e', '#f4d888', '#c8963a', '#4a300c']); };
    // 光背
    g.beginPath(); g.ellipse ? g.ellipse(cx, by - 120 * s, 54 * s, 80 * s, 0, 0, TAU) : g.arc(cx, by - 120 * s, 60 * s, 0, TAU);
    g.fillStyle = K.rad(g, cx, by - 120 * s, 10 * s, 80 * s, ['rgba(250,214,130,0.45)', 'rgba(190,140,50,0.35)', 'rgba(90,60,14,0.7)']); g.fill();
    if (q.model >= 1) { g.beginPath(); g.ellipse ? g.ellipse(cx, by - 120 * s, 50 * s, 76 * s, 0, 0, TAU) : g.arc(cx, by - 120 * s, 56 * s, 0, TAU); stroke(g, 2 * s, '#d8b060'); }
    circle(g, cx, by - 140 * s, 30 * s, 'rgba(255,230,160,0.18)');
    // 莲座
    g.beginPath(); g.moveTo(cx - 52 * s, by - 22 * s); g.quadraticCurveTo(cx, by + 6 * s, cx + 52 * s, by - 22 * s); g.lineTo(cx + 40 * s, by); g.lineTo(cx - 40 * s, by); g.closePath();
    g.fillStyle = gold(cx - 52 * s, cx + 52 * s); g.fill();
    if (q.model >= 1) for (var p = -3; p <= 3; p++) { g.beginPath(); g.moveTo(cx + p * 14 * s - 7 * s, by - 18 * s + Math.abs(p) * 2 * s); g.quadraticCurveTo(cx + p * 14 * s, by - 34 * s + Math.abs(p) * 3 * s, cx + p * 14 * s + 7 * s, by - 18 * s + Math.abs(p) * 2 * s); stroke(g, 1.5 * s, '#5a3a10'); }
    // 身体（结跏趺坐）
    g.beginPath(); g.moveTo(cx - 46 * s, by - 26 * s); g.quadraticCurveTo(cx - 50 * s, by - 50 * s, cx - 26 * s, by - 54 * s);
    g.quadraticCurveTo(cx - 34 * s, by - 110 * s, cx - 14 * s, by - 124 * s); g.lineTo(cx + 14 * s, by - 124 * s);
    g.quadraticCurveTo(cx + 34 * s, by - 110 * s, cx + 26 * s, by - 54 * s); g.quadraticCurveTo(cx + 50 * s, by - 50 * s, cx + 46 * s, by - 26 * s); g.closePath();
    g.fillStyle = gold(cx - 50 * s, cx + 50 * s); g.fill(); stroke(g, 1.6 * s, 'rgba(60,36,6,0.8)');
    if (q.model >= 1) { g.beginPath(); g.moveTo(cx - 26 * s, by - 54 * s); g.quadraticCurveTo(cx, by - 40 * s, cx + 26 * s, by - 54 * s); stroke(g, 1.5 * s, 'rgba(70,44,8,0.7)'); g.beginPath(); g.moveTo(cx - 12 * s, by - 118 * s); g.quadraticCurveTo(cx, by - 96 * s, cx + 12 * s, by - 118 * s); stroke(g, 1.4 * s, 'rgba(70,44,8,0.6)'); }
    // 双手（定印）
    ell(g, cx, by - 50 * s, 16 * s, 7 * s, K.rgba('#f4d888', 0.7));
    // 头与肉髻
    ell(g, cx, by - 140 * s, 15 * s, 18 * s, gold(cx - 15 * s, cx + 15 * s));
    ell(g, cx, by - 160 * s, 9 * s, 8 * s, gold(cx - 9 * s, cx + 9 * s));
    if (q.model >= 1) { seg(g, cx - 7 * s, by - 140 * s, cx - 2 * s, by - 140 * s, 1.2 * s, '#5a3a10'); seg(g, cx + 2 * s, by - 140 * s, cx + 7 * s, by - 140 * s, 1.2 * s, '#5a3a10'); }
  }
  // 经卷（卷轴）横放
  function scroll(g, q, x, y, len, r, col) {
    g.fillStyle = vcylGrad(g, y - r, r * 2, col || '#d8ccb0'); g.fillRect(x, y - r, len, r * 2);
    ell(g, x, y, r * 0.45, r, K.shade(col || '#d8ccb0', -0.3)); ell(g, x + len, y, r * 0.45, r, K.shade(col || '#d8ccb0', 0.1));
    rect(g, x + len * 0.45, y - r, len * 0.08, r * 2, '#7a2a20');
    seg(g, x - 6, y, x, y, 3, '#4a2a10'); seg(g, x + len, y, x + len + 6, y, 3, '#4a2a10');
  }
  // 布帘：x,y 顶，w 宽，h 高；folds 褶数；gather 收拢比（0 平展）
  function curtain(g, q, x, y, w, h, o) {
    o = o || {};
    var col = o.col || '#26406a', n = o.folds || M(q, 6, 10, 14), rnd = K.rng(o.seed || 31);
    g.beginPath(); g.rect(x, y, w, h); texFill(g, q, col, o.t || TX.blueF);
    // 褶皱：竖向明暗条
    for (var i = 0; i < n; i++) {
      var fx = x + w * i / n, fw = w / n;
      g.fillStyle = K.lin(g, fx, 0, fx + fw, 0, [[0, lo(0.42)], [0.35, warm(0.06)], [0.55, hi(0.1)], [0.8, lo(0.15)], [1, lo(0.45)]]);
      g.fillRect(fx, y, fw, h);
    }
    // 下摆的波浪
    g.beginPath(); g.moveTo(x, y + h);
    for (var j = 0; j <= n; j++) g.quadraticCurveTo(x + w * (j - 0.5) / n, y + h + (j % 2 ? 8 : -2), x + w * j / n, y + h + rnd.range(-2, 3));
    g.lineTo(x + w, y + h - 10); g.lineTo(x, y + h - 10); g.closePath(); g.fillStyle = K.shade(col, -0.35); g.fill();
    // 帘杆与吊环
    if (o.rod !== false) {
      g.fillStyle = vcylGrad(g, y - 14, 12, o.rodCol || '#8a8a88'); g.fillRect(x - 20, y - 14, w + 40, 12);
      if (q.model >= 1) for (var r = 0; r < n; r++) { g.beginPath(); g.arc(x + w * (r + 0.5) / n, y - 6, 7, 0, TAU); stroke(g, 2.5, '#6a6a68'); }
    }
    g.fillStyle = K.lin(g, 0, y, 0, y + h, [lo(0.25), lo(0), lo(0.2)]); g.fillRect(x, y, w, h);
  }

  /* ================================================================
   * 杜鹃钟（布谷鸟钟）：胡桃木屋形，小门、表盘、钟摆（刻着雏菊）、两只松果形重锤
   *   cx 中心，top 屋脊 y，s 缩放。返回底部出线点
   * ================================================================ */
  function cuckooClock(g, q, cx, top, s, o) {
    o = o || {};
    var walnut = '#4a2e1a', dark = '#2a180c', bw = 140 * s, bh = 150 * s, by = top + 54 * s;
    if (q.light >= 1) softRect(g, cx - bw / 2 + 10 * s, top + 16 * s, bw, bh + 60 * s, 14 * s, 0.4);
    // 链条与重锤（在钟体后面先画）
    var chainY = by + bh;
    for (var c = -1; c <= 1; c += 2) {
      var chx = cx + c * 26 * s, wy = chainY + (o.chains ? o.chains[c < 0 ? 0 : 1] : (c < 0 ? 170 : 130)) * s;
      if (q.model >= 1) for (var cy = chainY; cy < wy; cy += 7 * s) ell(g, chx, cy + 3 * s, 2.2 * s, 3.4 * s, '#8a7040');
      else seg(g, chx, chainY, chx, wy, 2 * s, '#8a7040');
      // 松果锤
      g.beginPath(); g.moveTo(chx, wy); g.quadraticCurveTo(chx - 14 * s, wy + 10 * s, chx - 12 * s, wy + 40 * s); g.quadraticCurveTo(chx, wy + 64 * s, chx + 12 * s, wy + 40 * s); g.quadraticCurveTo(chx + 14 * s, wy + 10 * s, chx, wy); g.closePath();
      g.fillStyle = K.lin(g, chx - 14 * s, 0, chx + 14 * s, 0, ['#2a1a0a', '#7a5a2a', '#b08848', '#5a3a1a']); g.fill();
      if (q.model >= 1) for (var sc = 0; sc < 5; sc++) { var sy = wy + 10 * s + sc * 9 * s; seg(g, chx - 10 * s, sy, chx, sy + 6 * s, 1.2 * s, lo(0.45)); seg(g, chx, sy + 6 * s, chx + 10 * s, sy, 1.2 * s, lo(0.45)); }
      circle(g, chx, wy + 2 * s, 3 * s, '#c8a050');
    }
    // 钟摆
    var px = cx + 4 * s, pTop = by + bh - 10 * s, pLen = (o.pend || 120) * s;
    seg(g, cx, pTop, px, pTop + pLen, 3 * s, '#6a4a22');
    g.save(); g.translate(px, pTop + pLen); g.rotate(0.04);
    g.beginPath(); g.moveTo(0, -26 * s); g.quadraticCurveTo(22 * s, -20 * s, 20 * s, 2 * s); g.quadraticCurveTo(14 * s, 22 * s, 0, 24 * s); g.quadraticCurveTo(-14 * s, 22 * s, -20 * s, 2 * s); g.quadraticCurveTo(-22 * s, -20 * s, 0, -26 * s); g.closePath();
    g.fillStyle = K.lin(g, -20 * s, 0, 20 * s, 0, ['#3a2410', '#7a5230', '#4a2e18']); g.fill();
    // 雏菊浮雕
    for (var pe = 0; pe < 10; pe++) { var pa = pe / 10 * TAU; ell(g, Math.cos(pa) * 8 * s, Math.sin(pa) * 8 * s, 4.5 * s, 2 * s, 'rgba(222,196,150,0.55)'); }
    circle(g, 0, 0, 3.5 * s, 'rgba(230,190,90,0.7)');
    g.restore();
    // 钟体（屋形）
    g.beginPath(); g.rect(cx - bw / 2, by, bw, bh); texFill(g, q, walnut, TX.teak);
    g.fillStyle = K.lin(g, cx - bw / 2, 0, cx + bw / 2, 0, [hi(0.04), lo(0.05), lo(0.35)]); g.fillRect(cx - bw / 2, by, bw, bh);
    bevel(g, cx - bw / 2, by, bw, bh, 4 * s, 0.12, 0.45);
    // 屋顶（两坡，木瓦）
    var rw = bw * 0.68 + 18 * s;
    fillP(g, [cx, top, cx + rw, by + 12 * s, cx + rw - 10 * s, by + 22 * s, cx, top + 16 * s, cx - rw + 10 * s, by + 22 * s, cx - rw, by + 12 * s], dark);
    for (var side = -1; side <= 1; side += 2) {
      K.poly(g, [cx, top + 4 * s, cx + side * rw, by + 12 * s, cx + side * (rw - 8 * s), by + 18 * s, cx, top + 14 * s]);
      g.fillStyle = K.lin(g, cx, top, cx + side * rw, by, [K.shade(walnut, 0.08), K.shade(walnut, -0.25)]); g.fill();
      if (q.model >= 1) for (var sh = 1; sh < 6; sh++) { var t = sh / 6; seg(g, cx + side * rw * t, top + (by + 12 * s - top) * t, cx + side * rw * t + side * 3 * s, top + (by + 12 * s - top) * t + 8 * s, 1.5 * s, lo(0.5)); }
    }
    // 屋檐下的小门（布谷鸟住的地方）
    var dx = cx - 16 * s, dy = by + 10 * s;
    rect(g, dx - 3 * s, dy - 3 * s, 38 * s, 40 * s, dark);
    g.beginPath(); g.rect(dx, dy, 32 * s, 34 * s); texFill(g, q, '#5a3a20', TX.teak); groove(g, dx + 4 * s, dy + 4 * s, 24 * s, 26 * s, 2 * s, 0.35);
    circle(g, dx + 26 * s, dy + 18 * s, 2 * s, '#c8a050');
    if (o.bird) { fillP(g, [cx - 4 * s, dy + 34 * s, cx + 26 * s, dy + 28 * s, cx + 4 * s, dy + 22 * s], '#5a4a3a'); circle(g, cx + 8 * s, dy + 26 * s, 6 * s, '#6a5a48'); }
    // 雕刻的叶饰（左右、顶部）
    if (q.model >= 1) {
      for (var lf = 0; lf < M(q, 0, 4, 7); lf++) {
        for (var sd = -1; sd <= 1; sd += 2) {
          var lx = cx + sd * (bw / 2 + 4 * s), ly = by + 20 * s + lf * 20 * s;
          g.beginPath(); g.moveTo(lx, ly); g.quadraticCurveTo(lx + sd * 20 * s, ly + 4 * s, lx + sd * 14 * s, ly + 18 * s); g.quadraticCurveTo(lx + sd * 4 * s, ly + 12 * s, lx, ly); g.closePath();
          g.fillStyle = K.lin(g, lx, ly, lx + sd * 20 * s, ly + 18 * s, ['#6a4a2a', '#2a180c']); g.fill();
        }
      }
      // 顶部小鸟饰
      fillP(g, [cx - 14 * s, top + 2 * s, cx + 18 * s, top - 4 * s, cx + 4 * s, top - 14 * s, cx - 10 * s, top - 10 * s], '#3a2414');
    }
    // 表盘
    var dcx = cx, dcy = by + 92 * s, dr = 36 * s;
    circle(g, dcx, dcy, dr + 5 * s, dark);
    g.fillStyle = K.rad(g, dcx - dr * 0.3, dcy - dr * 0.3, 2, dr, ['#6a4a2a', '#4a2e18']); circle(g, dcx, dcy, dr, g.fillStyle);
    for (var n = 0; n < 12; n++) {
      var a = n / 12 * TAU - PI / 2;
      g.save(); g.translate(dcx + Math.cos(a) * dr * 0.78, dcy + Math.sin(a) * dr * 0.78); g.rotate(a + PI / 2);
      rect(g, -2.4 * s, -5 * s, 4.8 * s, 10 * s, '#e8dcc0'); g.restore();
    }
    // 指针：慢了几分钟的分针（停在整点前）
    var hh = o.hh === undefined ? 9 : o.hh, mm = o.mm === undefined ? 27 : o.mm;
    var ah = (hh + mm / 60) / 12 * TAU - PI / 2, am = mm / 60 * TAU - PI / 2;
    g.save(); g.lineCap = 'round';
    seg(g, dcx, dcy, dcx + Math.cos(ah) * dr * 0.5, dcy + Math.sin(ah) * dr * 0.5, 4 * s, '#d8c8a0');
    seg(g, dcx, dcy, dcx + Math.cos(am) * dr * 0.78, dcy + Math.sin(am) * dr * 0.78, 2.6 * s, '#d8c8a0');
    g.restore();
    circle(g, dcx, dcy, 3.5 * s, '#c8a050');
    if (q.light >= 1) { g.beginPath(); g.arc(dcx, dcy, dr, PI * 1.1, PI * 1.6); stroke(g, 2 * s, 'rgba(255,240,210,0.25)'); }
    return { x: cx, y: by + bh, top: top, w: bw };
  }

  /* ---------------- 侧墙物件 ---------------- */
  // 侧墙上的木门（透视）：x0→x1 屏幕范围（x0 靠后墙），v0 门顶高度比例
  function sideDoor(g, q, R, side, x0, x1, v0, o) {
    o = o || {};
    var col = o.col || '#5a3c22', fc = o.frame || '#2e1e10';
    var fr = sideMap(R, side, x0 + (x1 - x0) * -0.08, x1 + (x1 - x0) * 0.08, v0 - 0.035, 1);
    mapPoly(g, fr, [0, 0, 1, 0, 1, 1, 0, 1]); texFill(g, q, fc, o.ft || TX.teak);
    mapFill(g, fr, [0, 0, 1, 0, 1, 1, 0, 1], lo(0.25));
    var f = sideMap(R, side, x0, x1, v0, 1);
    mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); texFill(g, q, col, o.t || TX.oak);
    var a = f(0, 0), b = f(1, 0);
    mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = K.lin(g, a[0], 0, b[0], 0, side === 'L' ? [lo(0.15), lo(0.35)] : [lo(0.35), lo(0.15)]); g.fill();
    // 门板的凹槽
    if (o.glass) {
      mapRect(g, f, 0.18, 0.08, 0.82, 0.42, '#1a1c1e');
      mapRect(g, f, 0.21, 0.1, 0.79, 0.4, o.glassCol || 'rgba(150,160,170,0.8)');
      mapSeg(g, f, 0.5, 0.1, 0.5, 0.4, 4, K.shade(col, -0.2));
      mapRect(g, f, 0.18, 0.5, 0.82, 0.92, lo(0.18));
    } else {
      mapRect(g, f, 0.16, 0.07, 0.84, 0.44, lo(0.2)); mapSeg(g, f, 0.16, 0.07, 0.84, 0.07, 2, lo(0.4)); mapSeg(g, f, 0.16, 0.07, 0.16, 0.44, 2, lo(0.4));
      mapRect(g, f, 0.16, 0.52, 0.84, 0.93, lo(0.2)); mapSeg(g, f, 0.16, 0.52, 0.84, 0.52, 2, lo(0.4)); mapSeg(g, f, 0.16, 0.52, 0.16, 0.93, 2, lo(0.4));
    }
    // 把手
    var kp = f(side === 'L' ? 0.86 : 0.14, 0.53);
    ell(g, kp[0], kp[1], 6, 10, '#8a7a5a'); circle(g, kp[0] - 1, kp[1] - 1, 5, '#c8b080');
    if (o.gap) { mapRect(g, f, 0, 0.985, 1, 1, o.gap); }
    return f;
  }
  // 侧墙上的布帘（透视）：x0→x1 屏幕范围，v0..v1
  function sideCurtain(g, q, R, side, x0, x1, v0, v1, o) {
    o = o || {};
    var col = o.col || '#26406a', n = o.folds || M(q, 6, 9, 12), f = sideMap(R, side, x0, x1, v0, v1);
    mapPoly(g, f, [0, 0, 1, 0, 1, 1.01, 0, 1.01]); texFill(g, q, col, o.t || TX.blueF);
    for (var i = 0; i < n; i++) {
      var u0 = i / n, u1 = (i + 1) / n, a = f(u0, 0), b = f(u1, 0);
      mapPoly(g, f, [u0, 0, u1, 0, u1, 1.01, u0, 1.01]);
      g.fillStyle = K.lin(g, a[0], 0, b[0], 0, [[0, lo(0.45)], [0.35, warm(0.05)], [0.55, hi(0.1)], [0.8, lo(0.12)], [1, lo(0.45)]]); g.fill();
      // 下摆
      var c = f(u0, 1.01), d = f(u1, 1.01), m = f((u0 + u1) / 2, 1.01);
      g.beginPath(); g.moveTo(c[0], c[1] - 8); g.quadraticCurveTo(m[0], m[1] + 12, d[0], d[1] - 8); g.lineTo(d[0], d[1] - 14); g.lineTo(c[0], c[1] - 14); g.closePath();
      g.fillStyle = K.shade(col, -0.3); g.fill();
    }
    var top0 = f(0, 0), top1 = f(1, 0), bot0 = f(0, 1), bot1 = f(1, 1);
    mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = K.lin(g, 0, Math.min(top0[1], top1[1]), 0, Math.max(bot0[1], bot1[1]), [lo(0.25), lo(0), lo(0.25)]); g.fill();
    // 帘杆
    var r0 = f(-0.06, -0.012), r1 = f(1.06, -0.012);
    seg(g, r0[0], r0[1], r1[0], r1[1], 10, '#6a6a68'); seg(g, r0[0], r0[1] - 3, r1[0], r1[1] - 3, 2.5, hi(0.35));
    if (q.model >= 1) for (var r = 0; r < n; r++) { var p = f((r + 0.5) / n, 0); g.beginPath(); g.arc(p[0], p[1] - 2, 6, 0, TAU); stroke(g, 2, '#7a7a78'); }
    return f;
  }
  // 高处的小铁栅窗（磨砂玻璃，雨天的灰光）
  function barWindow(g, q, x, y, w, h, o) {
    o = o || {};
    var rnd = K.rng(o.seed || 81), fr = o.frame || '#2a2c2c';
    rect(g, x - 16, y - 16, w + 32, h + 32, K.shade(o.wall || '#b8b4aa', -0.25));
    bevel(g, x - 16, y - 16, w + 32, h + 32, 8, 0.1, 0.4);
    g.fillStyle = K.lin(g, x, y, x + w * 0.3, y + h, o.sky || ['#9aa4ae', '#c4ccd2', '#8a949e']); g.fillRect(x, y, w, h);
    // 雨水沿玻璃流下
    if (q.model >= 1) for (var i = 0; i < M(q, 0, 10, 20); i++) {
      var rx = x + rnd() * w, ry = y + rnd() * h * 0.5, rl = 20 + rnd() * h * 0.5;
      seg(g, rx, ry, rx + rnd.range(-3, 3), Math.min(y + h, ry + rl), 1.2, 'rgba(70,80,92,0.35)');
      circle(g, rx, Math.min(y + h - 2, ry + rl), 1.8, 'rgba(230,236,242,0.5)');
    }
    // 窗框（十字）
    rect(g, x + w / 2 - 4, y, 8, h, fr); rect(g, x, y + h / 2 - 4, w, 8, fr);
    g.strokeStyle = fr; g.lineWidth = 6; g.strokeRect(x, y, w, h);
    // 铁栅
    var nb = o.bars || 4;
    for (var b = 1; b < nb; b++) { var bx = x + w * b / nb; g.fillStyle = cylGrad(g, bx - 5, 10, '#2e3030'); g.fillRect(bx - 5, y - 10, 10, h + 20); }
    rect(g, x - 16, y + h + 10, w + 32, 10, K.shade(o.wall || '#b8b4aa', -0.1)); rect(g, x - 16, y + h + 18, w + 32, 4, lo(0.35));
    return { x: x, y: y, w: w, h: h };
  }
  function windowGlow(g, q, Wn, a, col) {
    if (!Wn || q.light < 1) return;
    col = col || '#c8d4e0';
    glowOn(g, function () { g.fillStyle = K.lin(g, 0, Wn.y, 0, Wn.y + Wn.h, [K.rgba(col, a), K.rgba(col, a * 0.4)]); g.fillRect(Wn.x, Wn.y, Wn.w, Wn.h); });
    if (q.light >= 2) K.glow(g, Wn.x + Wn.w / 2, Wn.y + Wn.h / 2, Math.max(Wn.w, Wn.h) * 1.2, col, a * 0.5);
  }
  // 茶具（托盘、急须、两只茶杯）
  function teaSet(g, q, cx, by, s) {
    // 托盘
    fillP(g, [cx - 110 * s, by, cx + 110 * s, by, cx + 96 * s, by - 14 * s, cx - 96 * s, by - 14 * s], '#2a1a10');
    rect(g, cx - 110 * s, by, 220 * s, 5 * s, '#1a0e06');
    // 急须（侧把小茶壶）
    var tx = cx - 34 * s, ty = by - 8 * s;
    ell(g, tx, ty - 22 * s, 30 * s, 24 * s, K.lin(g, tx - 30 * s, 0, tx + 30 * s, 0, ['#3a2a20', '#7a5a44', '#4a3428']));
    ell(g, tx, ty - 44 * s, 16 * s, 5 * s, '#5a4232'); circle(g, tx, ty - 48 * s, 4 * s, '#3a2a20');
    seg(g, tx + 26 * s, ty - 26 * s, tx + 46 * s, ty - 40 * s, 6 * s, '#5a4232');
    seg(g, tx - 26 * s, ty - 22 * s, tx - 56 * s, ty - 30 * s, 7 * s, '#4a3428');
    // 茶杯
    for (var i = 0; i < 2; i++) {
      var ux = cx + (30 + i * 46) * s, uy = by - 8 * s;
      fillP(g, [ux - 16 * s, uy - 30 * s, ux + 16 * s, uy - 30 * s, ux + 12 * s, uy, ux - 12 * s, uy], K.lin(g, ux - 16 * s, 0, ux + 16 * s, 0, ['#9a9a90', '#e8e4d8', '#b8b4a8']));
      ell(g, ux, uy - 30 * s, 16 * s, 4 * s, '#6a7a5a'); rect(g, ux - 16 * s, uy - 22 * s, 32 * s, 3 * s, 'rgba(60,90,110,0.5)');
    }
  }

  /* ================================================================
   * 教诲室 kyokai_room —— 刑场入口第一间：小佛坛、相对的两把椅子、矮桌上的茶具、蓝帘遮着通往前室的门
   * ================================================================ */
  function drawKyokai(g, q) {
    setKey(0.2);
    var R = PR(960, 430, 300, 110, 1600, 780), rnd = K.rng(4501);
    shell(g, q, R, {
      back: { col: '#c4bcac', t: TX.wallC }, side: { col: '#bcb4a4', t: TX.wallC },
      ceil: { col: '#a8a294', t: TX.wallC }, sideL: 0.45, sideR: 0.4
    });
    // 天花的木格（竿缘）
    if (q.model >= 1) {
      for (var cb = 0; cb <= 6; cb++) { var X = lerp(R.bx, R.bx1, cb / 6), a0 = R.cp(X, 1), a1 = R.cp(X, 4); seg(g, a0[0], a0[1], a1[0], a1[1], 5, 'rgba(60,40,24,0.55)'); }
      for (var cz = 0; cz < 3; cz++) { var kk = 1.12 + cz * 0.22, c0 = R.cp(R.bx, kk), c1 = R.cp(R.bx1, kk); seg(g, c0[0], c0[1], c1[0], c1[1], 4 * kk, 'rgba(60,40,24,0.5)'); }
    }
    // 腰板（后墙 + 侧墙）
    var wv = 0.66, wy = lerp(R.by, R.by1, wv);
    g.beginPath(); g.rect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy); texFill(g, q, '#4a3220', TX.panel);
    g.fillStyle = K.lin(g, 0, wy, 0, R.by1, [warm(0.05), lo(0.3)]); g.fillRect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy);
    if (q.model >= 1) for (var px = R.bx + 30; px < R.bx1 - 100; px += 170) groove(g, px, wy + 30, 140, R.by1 - wy - 70, 4, 0.3);
    rect(g, R.bx, wy - 10, R.bx1 - R.bx, 14, '#2e1e10'); rect(g, R.bx, wy - 10, R.bx1 - R.bx, 2, warm(0.25));
    sideBand(g, q, R, 'L', wv, 1, '#4a3220', TX.panel, lo(0.35));
    sideBand(g, q, R, 'R', wv, 1, '#4a3220', TX.panel, lo(0.3));
    sideBand(g, q, R, 'L', wv - 0.016, wv, '#2e1e10', null);
    sideBand(g, q, R, 'R', wv - 0.016, wv, '#2e1e10', null);
    // 后墙左：一幅挂轴（墨迹）
    (function () {
      var x = 400, y = 196, w = 120, h = 290;
      if (q.light >= 1) softRect(g, x + 6, y + 8, w, h, 10, 0.3);
      rect(g, x, y, w, h, '#5a5a48'); rect(g, x + 12, y + 30, w - 24, h - 66, '#e2dac6');
      g.beginPath(); g.rect(x + 12, y + 30, w - 24, h - 66); texOver(g, q, TX.paper, 'multiply', 0.5);
      rect(g, x - 6, y - 6, w + 12, 10, '#2a1a10'); rect(g, x - 8, y + h - 4, w + 16, 12, '#2a1a10');
      // 一行墨字（抽象笔画）
      var gx = x + w / 2;
      for (var i = 0; i < 4; i++) { var cy = y + 64 + i * 50; seg(g, gx - 16, cy, gx + 14, cy - 3, 4, 'rgba(30,26,22,0.8)'); seg(g, gx - 2, cy - 18, gx + 2, cy + 18, 4, 'rgba(30,26,22,0.8)'); if (i % 2) seg(g, gx - 12, cy + 12, gx + 12, cy + 16, 3, 'rgba(30,26,22,0.7)'); }
      circle(g, gx + 20, y + h - 52, 5, 'rgba(160,40,30,0.7)');
      seg(g, x + w / 2, y - 6, x + w / 2 - 30, y - 40, 1.5, '#3a3a3a'); seg(g, x + w / 2, y - 6, x + w / 2 + 30, y - 40, 1.5, '#3a3a3a');
      circle(g, x + w / 2, y - 42, 3, '#6a6a6a');
    })();
    // 后墙右：高处的小铁栅窗（雨）
    var Wn = barWindow(g, q, 1310, 190, 170, 130, { seed: 4502, wall: '#c4bcac', bars: 4 });
    // ---- 佛坛（锚点 680-1240, 160-600）----
    var TY = 548, TB = R.fy(1.03);
    (function () {
      // 佛龛：黑漆框、金色内壁、两扇打开的门
      var cx = 960, x = 790, y = 176, w = 340, h = 360;
      if (q.light >= 1) softRect(g, x + 8, y + 10, w, h, 14, 0.45);
      // 打开的门扇（向两侧斜开）
      for (var sd = -1; sd <= 1; sd += 2) {
        var ex = sd < 0 ? x : x + w, ox = ex + sd * 58;
        fillP(g, [ex, y + 6, ox, y + 22, ox, y + h - 16, ex, y + h], '#120c08');
        if (q.model >= 1) {
          fillP(g, [ex + sd * 6, y + 20, ox - sd * 5, y + 32, ox - sd * 5, y + h - 28, ex + sd * 6, y + h - 14], K.lin(g, ex, 0, ox, 0, ['#6a4a18', '#a8823c', '#5a3c10']));
          for (var gr = 0; gr < 4; gr++) { var gy0 = y + 40 + gr * 76; seg(g, ex + sd * 10, gy0, ox - sd * 9, gy0 + 10, 1.5, 'rgba(40,24,6,0.6)'); }
        }
      }
      rect(g, x, y, w, h, '#14100c');
      bevel(g, x, y, w, h, 6, 0.22, 0.5);
      // 屋顶状的上楣
      fillP(g, [x - 26, y + 6, x + w + 26, y + 6, x + w + 6, y - 22, x - 6, y - 22], '#1a120c');
      rect(g, x - 26, y + 2, w + 52, 8, '#8a6a2a'); rect(g, x - 26, y + 2, w + 52, 2, warm(0.4));
      // 内壁
      var ix = x + 22, iy = y + 24, iw = w - 44, ih = h - 40;
      g.fillStyle = K.rad(g, cx, iy + ih * 0.35, 20, ih * 0.9, ['#8a6428', '#5a3e14', '#2a1804']); g.fillRect(ix, iy, iw, ih);
      if (q.model >= 1) { for (var cl = 0; cl < 5; cl++) seg(g, ix + iw * (cl + 0.5) / 5, iy, ix + iw * (cl + 0.5) / 5, iy + ih * 0.7, 1.5, 'rgba(60,36,8,0.35)'); }
      // 天盖（垂饰）
      fillP(g, [ix + 30, iy, ix + iw - 30, iy, ix + iw - 50, iy + 30, ix + 50, iy + 30], '#a88438');
      if (q.model >= 1) for (var tg = 0; tg < 7; tg++) { var tx = ix + 60 + tg * (iw - 120) / 6; seg(g, tx, iy + 30, tx, iy + 52, 1.5, '#d8b860'); circle(g, tx, iy + 54, 3, '#e8c870'); }
      // 须弥坛（台阶）
      rect(g, ix + 20, iy + ih - 70, iw - 40, 20, '#2a1a0c'); rect(g, ix + 10, iy + ih - 50, iw - 20, 50, '#1a100a');
      rect(g, ix + 10, iy + ih - 50, iw - 20, 4, '#b08a3a'); rect(g, ix + 20, iy + ih - 70, iw - 40, 3, '#b08a3a');
      buddha(g, q, cx, iy + ih - 70, 0.92);
      // 小灯笼（金）
      for (var lt = -1; lt <= 1; lt += 2) {
        var lx = cx + lt * 112, ly = iy + 66;
        seg(g, lx, iy + 30, lx, ly, 1.5, '#c8a050');
        fillP(g, [lx - 10, ly, lx + 10, ly, lx + 8, ly + 30, lx - 8, ly + 30], K.lin(g, lx - 10, 0, lx + 10, 0, ['#6a4a1a', '#e8c878', '#7a5a22']));
      }
      // 内侧的阴影
      if (q.light >= 1) K.ao(g, ix, iy, iw, ih, 40, 0.5);
      // 佛龛下的抽屉层
      rect(g, x, y + h - 4, w, 24, '#1a120c'); rect(g, x + 20, y + h + 2, w / 2 - 30, 12, '#2a1e14'); rect(g, x + w / 2 + 10, y + h + 2, w / 2 - 30, 12, '#2a1e14');
      circle(g, x + w / 4, y + h + 8, 2.5, '#c8a050'); circle(g, x + w * 3 / 4, y + h + 8, 2.5, '#c8a050');
    })();
    // 经机（前桌）：顶面、前裙、桌腿
    (function () {
      var x = 700, w = 520;
      if (q.light >= 1) K.contact(g, 960, TB, 300, 12, 0.55);
      var top = [x, TY, x + w, TY].concat(R.p(x + w, TY, 0.94), R.p(x, TY, 0.94));
      K.poly(g, top); texFill(g, q, '#3a2414', TX.teakH); fillP(g, top, warm(0.08));
      g.beginPath(); g.rect(x - 6, TY, w + 12, 26); texFill(g, q, '#2a180c', TX.teakH); rect(g, x - 6, TY, w + 12, 2, warm(0.3)); rect(g, x - 6, TY + 24, w + 12, 3, lo(0.4));
      // 前裙（雕花）
      g.beginPath(); g.rect(x + 20, TY + 26, w - 40, 44); texFill(g, q, '#2a180c', TX.teakH); rect(g, x + 20, TY + 26, w - 40, 44, lo(0.2));
      if (q.model >= 1) for (var sc = 0; sc < 5; sc++) { var sx = x + 60 + sc * (w - 120) / 4; g.beginPath(); g.arc(sx, TY + 48, 14, PI * 0.1, PI * 0.9, true); stroke(g, 2, 'rgba(176,138,58,0.55)'); }
      // 腿（猫足）
      for (var lg = 0; lg < 2; lg++) {
        var lx = lg ? x + w - 46 : x + 18;
        g.beginPath(); g.moveTo(lx, TY + 26); g.lineTo(lx + 28, TY + 26); g.lineTo(lx + 24, TB - 20); g.quadraticCurveTo(lx + 34 + (lg ? 10 : -10), TB - 6, lx + 24 + (lg ? 18 : -18), TB); g.lineTo(lx + 4, TB); g.closePath();
        texFill(g, q, '#2a180c', TX.teak); g.fillStyle = K.lin(g, lx, 0, lx + 28, 0, [warm(0.1), lo(0.35)]); g.fill();
      }
    })();
    // 桌上：烛台 ×2、花瓶 ×2、香炉、经卷、铃
    var C1 = candle(g, q, 808, TY + 6, 46, true), C2 = candle(g, q, 1112, TY + 6, 46, true);
    for (var vs = -1; vs <= 1; vs += 2) {
      var vx = 960 + vs * 210, vb = TY + 4;
      chrysanthemums(g, q, vx, vb - 54, 1, 4510 + vs);
      g.beginPath(); g.moveTo(vx - 12, vb - 58); g.quadraticCurveTo(vx - 26, vb - 30, vx - 18, vb); g.lineTo(vx + 18, vb); g.quadraticCurveTo(vx + 26, vb - 30, vx + 12, vb - 58); g.closePath();
      g.fillStyle = K.lin(g, vx - 24, 0, vx + 24, 0, ['#2a1e0c', '#8a6a2a', '#e0c070', '#7a5a22']); g.fill();
    }
    var CN = censer(g, q, 960, TY + 4, 1.25, 3);
    scroll(g, q, 1010, TY - 6, 66, 7, '#d8ccb0'); scroll(g, q, 1020, TY - 18, 60, 6, '#c8b890');
    // 铃（垫子上的钵）
    ell(g, 878, TY - 6, 26, 8, '#6a2020'); g.beginPath(); g.moveTo(856, TY - 10); g.quadraticCurveTo(858, TY - 38, 878, TY - 38); g.quadraticCurveTo(898, TY - 38, 900, TY - 10); g.closePath();
    g.fillStyle = brassGrad(g, 856, 0, 900, 0); g.fill();
    // ---- 侧墙：入口门（左，锚点 40-240）与蓝帘（右，锚点 1600-1880）----
    sideDoor(g, q, R, 'L', 240, 52, 0.25, { col: '#5a4028', glass: true, glassCol: 'rgba(120,128,136,0.85)', gap: 'rgba(200,190,170,0.5)' });
    sideCurtain(g, q, R, 'R', 1612, 1872, 0.07, 0.985, { col: '#24406e', t: TX.blueF, folds: M(q, 6, 8, 11) });
    // 地面：清漆木地板 + 小地毯
    plankFloor(g, q, R, { pw: 80, seed: 4521, far: '#3a2a1c', near: '#6a5038', t: TX.floorC, ta: 0.75 });
    shellAO(g, q, R, 0.42);
    (function () {
      var pts = floorQuad(R, 520, 1400, 1.06, 1.42);
      K.poly(g, pts); texFill(g, q, '#2e1e16', TX.rug); K.poly(g, pts); g.fillStyle = lo(0.15); g.fill();
      if (q.model >= 1) { var p2 = floorQuad(R, 548, 1372, 1.08, 1.39); K.poly(g, p2); stroke(g, 3, 'rgba(176,146,96,0.3)'); }
    })();
    // 再画一遍佛坛前桌腿下的接触阴影（地板画在后）
    if (q.light >= 1) { K.contact(g, 732, R.fy(1.03), 40, 8, 0.6); K.contact(g, 1188, R.fy(1.03), 40, 8, 0.6); }
    // 重绘前桌腿（被地板盖住的部分不存在：地板在后墙平面下方，桌腿落在 k=1.03）——桌子整体在地板之后画
    // ---- 矮桌（锚点 760-1160, 680-800）+ 茶具 ----
    (function () {
      var k = 1.15, y = 706, X0 = 790, X1 = 1130, kb = 0.93;
      var fl = R.fy(k);
      if (q.light >= 1) K.contact(g, 960, fl, 240, 16, 0.6);
      // 腿
      for (var lg = 0; lg < 4; lg++) {
        var Xl = lg % 2 ? X1 - 26 : X0 + 6, kl = lg < 2 ? k : k * 0.94;
        var p = R.p(Xl, y, kl), pb = R.fp(Xl, kl), lw = 20 * kl;
        g.beginPath(); g.rect(p[0], p[1], lw, pb[1] - p[1]); texFill(g, q, '#2a180c', TX.teak);
        rect(g, p[0], p[1], lw, pb[1] - p[1], lg < 2 ? lo(0.15) : lo(0.45));
      }
      // 天板
      var f0 = R.p(X0, y, k), f1 = R.p(X1, y, k), b1 = R.p(X1, y, k * kb), b0 = R.p(X0, y, k * kb);
      var topP = [f0[0], f0[1], f1[0], f1[1], b1[0], b1[1], b0[0], b0[1]];
      K.poly(g, topP); texFill(g, q, '#3a2414', TX.teakH); fillP(g, topP, warm(0.1));
      g.beginPath(); g.rect(f0[0], f0[1], f1[0] - f0[0], 20 * k); texFill(g, q, '#2a180c', TX.teakH);
      rect(g, f0[0], f0[1], f1[0] - f0[0], 2, warm(0.35)); rect(g, f0[0], f0[1] + 20 * k - 3, f1[0] - f0[0], 3, lo(0.4));
      teaSet(g, q, 960, f0[1] - 4, 1.05);
    })();
    // ---- 两把相对的椅子（锚点 400-1520, 600-880）----
    chairP(g, q, R, 600, 1.24, 1, { col: '#5a3c24', u: 1.05 });
    chairP(g, q, R, 1320, 1.24, -1, { col: '#5a3c24', u: 1.05 });
    // 吸顶灯
    var L0 = bowlLamp(g, q, 960, 54, 58, { cord: true, top: 0 });
    // ---- 光照 ----
    lightMap(g, q, '#3c3a48', [
      { x: 960, y: 220, r: 900, ry: 640, c: '#ffe0b0', i: 0.45, fall: 0.35 },
      { x: 960, y: 520, r: 420, ry: 300, c: '#ffc888', i: 0.5 },
      { x: 1395, y: 255, r: 420, ry: 360, c: '#a8b8d0', i: 0.3, q: 1 },
      { x: 960, y: 820, r: 700, ry: 260, c: '#e8d0b0', i: 0.22, q: 1 },
      { lin: [0, 0, W, 0], stops: [[0, 'rgba(40,40,60,0.0)'], [0.85, 'rgba(60,70,100,0.06)'], [1, 'rgba(70,80,120,0.16)']] }
    ]);
    windowGlow(g, q, Wn, 0.1, '#c0ccd8');
    shaft(g, q, [1320, 200, 1470, 200, 1300, 900, 1060, 900], '#c8d4e4', 0.045, 0, 200, 0, 900);
    emberGlow(g, q, CN.tips); smoke(g, q, CN.tips[1][0], CN.tips[1][1], 120, 0.22, 4531);
    if (q.light >= 1) { K.glow(g, C1.x, C1.y + 6, 120, '#ffb060', 0.25); K.glow(g, C2.x, C2.y + 6, 120, '#ffb060', 0.25); K.glow(g, 960, 380, 220, '#ffc860', 0.12); }
    if (q.light >= 1) { K.glow(g, L0.x, L0.y + 10, 260, '#ffe0b0', 0.25); }
    floorSheen(g, q, R, 960, 260, '#ffd8a0', 0.06);
    dust(g, q, 4541, 30, 1100, 200, 400, 600, '#e0e6f0', 0.25);
    finish(g, q, { vig: 0.55 });
  }
  DM.HDBG.def('kyokai_room', {
    draw: function (g, q) { drawKyokai(g, q); },
    lights: [LT(960, 70, 260, '#ffe0b0', 0.45, 0.02, 'lamp'), LT(808, 504, 70, '#ffb060', 0.5, 0.35, 'candle'), LT(1112, 504, 70, '#ffb060', 0.5, 0.35, 'candle'),
      LT(1395, 255, 160, '#b8c8dc', 0.3, 0, 'window')],
    key: { x: 0.1, color: '#f0dcc0', amb: '#34323e', rim: 0.35 },
    outdoor: false
  });

  /* ================================================================
   * 执行室 execution_room —— 方形的房间，地板正中红框的踏板，天花板的铁环与垂下的旧绳；
   * 正面是立会室的大玻璃窗（帘子半拉），左墙通往按钮室的门与前室的门，右侧往下的楼梯口（十三级）
   * ================================================================ */
  // 隔着玻璃的暗房间（立会室，从执行室看过去）
  function darkViewRoom(g, q, x, y, w, h) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = K.lin(g, 0, y, 0, y + h, ['#1c2026', '#262a30', '#15181c']); g.fillRect(x, y, w, h);
    // 对面的墙与长椅的剪影
    rect(g, x, y + h * 0.62, w, h * 0.38, '#121418');
    for (var b = 0; b < 2; b++) {
      var by = y + h * (0.7 + b * 0.14), bw = w * (0.5 + b * 0.16);
      rect(g, x + (w - bw) / 2 + w * 0.12, by, bw, 10 + b * 4, '#0a0c0e');
      rect(g, x + (w - bw) / 2 + w * 0.12, by - 30 - b * 6, bw, 6 + b * 2, '#0c0e10');
    }
    // 对面墙上的小灯（熄着）与门
    rect(g, x + w * 0.78, y + h * 0.22, w * 0.1, h * 0.46, '#181a1e'); rect(g, x + w * 0.78, y + h * 0.22, 2, h * 0.46, 'rgba(255,255,255,0.05)');
    g.restore();
  }
  function drawExecution(g, q) {
    setKey(0);
    var R = PR(960, 405, 540, 90, 1380, 720), rnd = K.rng(4601);
    shell(g, q, R, {
      back: { col: '#c8ccc8', t: TX.wallW }, side: { col: '#c0c4c0', t: TX.wallW },
      ceil: { col: '#c4c8c6', t: TX.wallW }, sideL: 0.3, sideR: 0.3
    });
    // 墙裙：灰绿油漆（后墙 + 侧墙）
    var wv = 0.66, wy = lerp(R.by, R.by1, wv);
    g.beginPath(); g.rect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy); texFill(g, q, '#8a968e', TX.wallG);
    rect(g, R.bx, wy, R.bx1 - R.bx, R.by1 - wy, lo(0.05));
    sideBand(g, q, R, 'L', wv, 1, '#8a968e', TX.wallG, lo(0.18));
    sideBand(g, q, R, 'R', wv, 1, '#8a968e', TX.wallG, lo(0.18));
    rect(g, R.bx, wy - 4, R.bx1 - R.bx, 6, '#5a645e');
    sideBand(g, q, R, 'L', wv - 0.008, wv, '#5a645e', null); sideBand(g, q, R, 'R', wv - 0.008, wv, '#5a645e', null);
    // 踢脚（深色）
    rect(g, R.bx, R.by1 - 16, R.bx1 - R.bx, 16, '#3a403c');
    sideBand(g, q, R, 'L', 0.975, 1, '#3a403c', null); sideBand(g, q, R, 'R', 0.975, 1, '#3a403c', null);
    // 墙上的水渍（雨季的潮气）
    if (q.model >= 1) {
      for (var st = 0; st < 3; st++) {
        var sx = 600 + st * 330 + rnd() * 80;
        g.fillStyle = K.lin(g, 0, R.by, 0, R.by + 140, ['rgba(120,110,90,0.12)', 'rgba(120,110,90,0)']); g.fillRect(sx, R.by, 40 + rnd() * 40, 140);
      }
    }
    // ---- 大玻璃窗（锚点 560-1360, 120-480）：后面是立会室，帘子半拉 ----
    var GX = 572, GY = 132, GW = 776, GH = 336;
    if (q.light >= 1) softRect(g, GX - 14, GY - 12, GW + 28, GH + 30, 12, 0.25);
    rect(g, GX - 14, GY - 14, GW + 28, GH + 28, '#8a908e'); bevel(g, GX - 14, GY - 14, GW + 28, GH + 28, 5, 0.25, 0.45);
    darkViewRoom(g, q, GX, GY, GW, GH);
    // 立会室一侧的帘子（深藏青，从左拉到约四成）
    (function () {
      g.save(); g.beginPath(); g.rect(GX, GY, GW, GH); g.clip();
      curtain(g, q, GX - 10, GY + 6, GW * 0.42, GH, { col: '#1c2438', t: TX.navyF, folds: M(q, 5, 8, 11), rod: false, seed: 4602 });
      // 拉开的那一侧：收拢的褶
      curtain(g, q, GX + GW - 60, GY + 6, 70, GH, { col: '#1c2438', t: TX.navyF, folds: 4, rod: false, seed: 4603 });
      rect(g, GX, GY, GW, 8, '#3a3e42');
      g.restore();
    })();
    // 玻璃：反光（冷光的斜条）+ 映出的日光灯
    glowOn(g, function () {
      g.save(); g.beginPath(); g.rect(GX, GY, GW, GH); g.clip();
      g.fillStyle = K.lin(g, GX, GY, GX + GW, GY + GH, ['rgba(200,215,230,0.10)', 'rgba(200,215,230,0.02)', 'rgba(200,215,230,0.08)']); g.fillRect(GX, GY, GW, GH);
      if (q.light >= 1) {
        fillP(g, [GX + 120, GY, GX + 220, GY, GX + 80, GY + GH, GX - 20, GY + GH], 'rgba(220,232,244,0.07)');
        fillP(g, [GX + 260, GY, GX + 290, GY, GX + 150, GY + GH, GX + 120, GY + GH], 'rgba(220,232,244,0.06)');
        fillP(g, [GX + 560, GY, GX + 640, GY, GX + 520, GY + GH, GX + 440, GY + GH], 'rgba(220,232,244,0.05)');
        rect(g, GX + 120, GY + 22, 170, 7, 'rgba(230,240,255,0.25)'); rect(g, GX + 486, GY + 22, 170, 7, 'rgba(230,240,255,0.25)');
      }
      g.restore();
    });
    // 窗框的中梃与窗台
    rect(g, GX + GW / 2 - 5, GY, 10, GH, '#7a807e'); rect(g, GX + GW / 2 - 5, GY, 3, GH, hi(0.3));
    rect(g, GX - 22, GY + GH + 12, GW + 44, 14, '#9aa09e'); rect(g, GX - 22, GY + GH + 24, GW + 44, 4, lo(0.3));
    // ---- 左墙：前室的门（锚点 400-520，挂着蓝帘的门洞）与按钮室的门（锚点 80-320）----
    (function () {
      var fr = sideMap(R, 'L', 528, 392, 0.27, 1);
      mapPoly(g, fr, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = '#6a706c'; g.fill();
      var f = sideMap(R, 'L', 520, 400, 0.3, 1);
      mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = '#101418'; g.fill();
      sideCurtain(g, q, R, 'L', 516, 404, 0.31, 0.985, { col: '#2a4a7a', t: TX.blueF, folds: M(q, 3, 4, 5) });
      // 帘子后透出的一点墙灯光
      var p = f(0.5, 0.02); if (q.light >= 1) K.glow(g, p[0], p[1] + 10, 60, '#ffd8a0', 0.12);
    })();
    (function () {
      var f = sideMap(R, 'L', 322, 86, 0.3, 1), fr = sideMap(R, 'L', 336, 66, 0.275, 1);
      mapPoly(g, fr, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = '#4a504c'; g.fill();
      mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); texFill(g, q, '#6a7670', TX.paintG);
      var a = f(0, 0), b = f(1, 0);
      mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = K.lin(g, a[0], 0, b[0], 0, [lo(0.1), lo(0.3)]); g.fill();
      mapRect(g, f, 0.12, 0.06, 0.88, 0.45, lo(0.12)); mapRect(g, f, 0.12, 0.52, 0.88, 0.94, lo(0.12));
      mapSeg(g, f, 0.12, 0.06, 0.88, 0.06, 2, hi(0.2)); mapSeg(g, f, 0.12, 0.52, 0.88, 0.52, 2, hi(0.2));
      // 门牌（白底小牌）
      mapRect(g, f, 0.3, 0.12, 0.7, 0.18, '#e8e8e2');
      mapSeg(g, f, 0.36, 0.15, 0.64, 0.15, 2.5, 'rgba(40,40,40,0.55)');
      // 把手
      var kp = f(0.84, 0.5); g.fillStyle = metalGrad(g, kp[0] - 12, 0, kp[0] + 12, 0, '#b8bcc0'); K.rr(g, kp[0] - 14, kp[1] - 5, 28, 10, 4); g.fill();
      circle(g, kp[0] + 10, kp[1], 7, '#9aa0a4');
      mapRect(g, f, 0, 0.985, 1, 1, 'rgba(10,10,10,0.8)');
    })();
    // ---- 右墙：换气格栅与电源开关盒 ----
    (function () {
      var f = sideMap(R, 'R', 1440, 1560, 0.1, 0.22);
      mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = '#9aa09e'; g.fill();
      for (var i = 1; i < 6; i++) mapSeg(g, f, 0.08, i / 6, 0.92, i / 6, 3, lo(0.45));
      var f2 = sideMap(R, 'R', 1470, 1500, 0.52, 0.6);
      mapPoly(g, f2, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = '#d8dad6'; g.fill(); mapRect(g, f2, 0.3, 0.3, 0.7, 0.7, '#8a8e8c');
    })();
    // ---- 地面：灰绿的油毡地砖 ----
    slabFloor(g, q, R, { far: '#5a625e', near: '#8a928e', t: TX.lino, ta: 0.6, joints: 85 });
    floorSheen(g, q, R, 960, 360, '#e8f0ff', 0.08);
    shellAO(g, q, R, 0.35);
    // ---- 踏板（锚点 680-1240, 720-960）：红框的活板，两扇，中间一条缝 ----
    var TP = { X0: 790, X1: 1130, k0: 1.09, k1: 1.72 };
    (function () {
      var outer = floorQuad(R, TP.X0 - 26, TP.X1 + 26, 1 / (1 / TP.k0 + 0.022), 1 / (1 / TP.k1 - 0.022));
      var inner = floorQuad(R, TP.X0, TP.X1, TP.k0, TP.k1);
      if (q.light >= 1) { K.poly(g, floorQuad(R, TP.X0 - 50, TP.X1 + 50, 1.05, 1.85)); g.fillStyle = lo(0.08); g.fill(); }
      // 红框（漆面）
      K.poly(g, outer); g.fillStyle = '#8c1c1a'; g.fill();
      K.poly(g, outer); g.fillStyle = K.lin(g, 0, outer[1], 0, outer[5], ['#6e1614', '#a42420']); g.fill();
      if (q.tex > 0) { K.poly(g, outer); texOver(g, q, TX.mottle, 'multiply', 0.18); }
      // 框内的细缝
      K.poly(g, floorQuad(R, TP.X0 - 4, TP.X1 + 4, 1 / (1 / TP.k0 + 0.003), 1 / (1 / TP.k1 - 0.003))); g.fillStyle = '#140a0a'; g.fill();
      // 活板本身：与地面同色的板，略暗
      K.poly(g, inner); g.fillStyle = K.lin(g, 0, inner[1], 0, inner[5], ['#5e6662', '#7c8480']); g.fill();
      if (q.tex > 0) { K.poly(g, inner); texOver(g, q, TX.lino, 'multiply', 0.5); }
      // 中缝（沿深度方向）
      var Xm = (TP.X0 + TP.X1) / 2, m0 = R.fp(Xm, TP.k0), m1 = R.fp(Xm, TP.k1);
      seg(g, m0[0], m0[1], m1[0], m1[1], 2.5, '#141010');
      // 铰链（两侧，各三只）
      for (var sd = 0; sd < 2; sd++) for (var hk = 0; hk < 3; hk++) {
        var kk = 1 / lerp(1 / TP.k0, 1 / TP.k1, 0.18 + hk * 0.32), X = sd ? TP.X1 - 14 : TP.X0 + 2;
        K.poly(g, floorQuad(R, X, X + 12, 1 / (1 / kk + 0.01), 1 / (1 / kk - 0.01))); g.fillStyle = '#3a3a3c'; g.fill();
      }
      // 框的高光边
      var e0 = R.fp(TP.X0 - 26, 1 / (1 / TP.k1 - 0.022)), e1 = R.fp(TP.X1 + 26, 1 / (1 / TP.k1 - 0.022));
      seg(g, e0[0], e0[1] - 1, e1[0], e1[1] - 1, 2, 'rgba(255,190,180,0.35)');
      if (q.light >= 2) { K.poly(g, outer); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = K.lin(g, 0, outer[1], 0, outer[5], ['rgba(255,240,240,0.0)', 'rgba(255,240,240,0.08)']); g.fill(); g.restore(); }
    })();
    // ---- 右侧往下的楼梯口（锚点 1600-1880, 600-1000）----
    (function () {
      var X0 = 1290, X1 = 1380, k0 = 1.56, k1 = 2.4;
      var hole = floorQuad(R, X0, X1, k0, k1);
      // 地面上的护边（水泥）
      K.poly(g, floorQuad(R, X0 - 18, X1, 1 / (1 / k0 + 0.02), k1 + 0.4)); g.fillStyle = '#6a706c'; g.fill();
      K.poly(g, hole); g.fillStyle = '#0c0e10'; g.fill();
      g.save(); K.poly(g, hole); g.clip();
      // 往下的台阶（十三级，往里越走越低）：右侧是墙往下延伸
      g.fillStyle = K.lin(g, 0, R.fy(k0), 0, H, ['#1a1c1e', '#3a3e3c']); g.fillRect(0, 0, W, H);
      // 台阶从远缘开始往近处（往下）走：看得见踢面与踏面
      var nS = 13, dzS = 0.03, riseS = 40, zF0 = 1 / k0;
      for (var i = 0; i < nS; i++) {
        var za = zF0 - i * dzS, zb = za - dzS, ka = 1 / za, kb = 1 / Math.max(0.05, zb), d0 = i * riseS, d1 = (i + 1) * riseS;
        var sh = clamp(1 - i * 0.16, 0.1, 1);
        // 踏面（深度 d0，从 ka 到 kb）
        var A = R.p(X0 - 60, R.by1 + d0, ka), B = R.p(X1, R.by1 + d0, ka), C = R.p(X1, R.by1 + d0, kb), D = R.p(X0 - 60, R.by1 + d0, kb);
        if (A[1] > H) break;
        fillP(g, [A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1]], K.mix('#121416', '#b4bab6', sh * 0.9));
        // 踢面（朝向镜头）
        var E = R.p(X1, R.by1 + d1, kb), F = R.p(X0 - 60, R.by1 + d1, kb);
        fillP(g, [D[0], D[1], C[0], C[1], E[0], E[1], F[0], F[1]], K.mix('#0a0c0e', '#6a706c', sh * 0.75));
        seg(g, D[0], D[1], C[0], C[1], 2.5, K.rgba('#d8dcda', sh * 0.5));
      }
      // 右侧墙往下的部分
      var w0 = R.p(X1, R.by1, k0), w1 = R.p(X1, R.by1, 8), w2 = R.p(X1, R.by1 + 700, 8), w3 = R.p(X1, R.by1 + 700, k0);
      K.poly(g, [w0[0], w0[1], w1[0], w1[1], w2[0], w2[1], w3[0], w3[1]]); g.fillStyle = K.lin(g, 0, w0[1], 0, H, ['#5a605c', '#2a2e2c']); g.fill();
      // 远端的竖壁（地板的厚度）
      var f0 = R.fp(X0 - 60, k0), f1 = R.fp(X1, k0);
      g.fillStyle = K.lin(g, 0, f0[1], 0, f0[1] + 50, ['#4a504c', 'rgba(12,14,16,0)']); g.fillRect(f0[0], f0[1], f1[0] - f0[0], 50);
      g.restore();
      // 栏杆：沿开口左缘与远缘
      var hR = 196;
      function post(X, k) { var a = R.p(X, R.by1 - hR, k), b = R.fp(X, k), w = 7 * k; g.fillStyle = cylGrad(g, a[0] - w / 2, w, '#9aa09e'); g.fillRect(a[0] - w / 2, a[1], w, b[1] - a[1]); return a; }
      var pts = [[X0 - 8, k0 + 0.02], [X0 - 8, 1.85], [X0 - 8, 2.2], [X0 + 46, k0 + 0.02], [X1 - 4, k0 + 0.02]];
      if (q.light >= 1) for (var c = 0; c < pts.length; c++) { var cp = R.fp(pts[c][0], pts[c][1]); K.contact(g, cp[0], cp[1], 14 * pts[c][1], 4 * pts[c][1], 0.5); }
      var tops = [];
      for (var p = 0; p < pts.length; p++) tops.push(post(pts[p][0], pts[p][1]));
      // 顶管与中管
      function rail(h, w) {
        var A = R.p(X0 - 8, R.by1 - h, 5), B = R.p(X0 - 8, R.by1 - h, k0 + 0.02), C = R.p(X1 - 4, R.by1 - h, k0 + 0.02);
        g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); stroke(g, w + 2, '#4a504c');
        g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); stroke(g, w, '#a8aeac');
        g.beginPath(); g.moveTo(A[0], A[1] - w * 0.25); g.lineTo(B[0], B[1] - w * 0.25); g.lineTo(C[0], C[1] - w * 0.25); stroke(g, w * 0.3, hi(0.5));
      }
      rail(hR, 10); rail(hR * 0.5, 6);
      void tops;
    })();
    // ---- 天花：日光灯两组 + 铁环（锚点 912-1008, 0-64）----
    var F1 = fluoLamp(g, q, 700, 58, 200, { h: 18 }), F2 = fluoLamp(g, q, 1220, 58, 200, { h: 18 });
    (function () {
      ell(g, 960, 36, 40, 10, '#6a6e70'); ell(g, 960, 34, 34, 7, '#8a8e90');
      if (q.light >= 1) ell(g, 960, 33, 26, 4, hi(0.2));
      g.beginPath(); g.arc(960, 50, 15, 0, TAU); stroke(g, 6, '#2a2c2e'); g.beginPath(); g.arc(960, 50, 15, PI * 1.1, PI * 1.6); stroke(g, 2, hi(0.35));
      rect(g, 954, 32, 12, 8, '#3a3c3e');
    })();
    // ---- 垂下的旧绳（锚点 880-1040, 64-624）----
    var N = noose(g, q, 960, 64, 452, 9, 64, 112, 3);
    // 绳的投影（落在窗下的墙上，很淡）
    if (q.light >= 1) { g.save(); g.globalAlpha = 0.12; seg(g, 990, 470, 1000, 700, 8, '#000'); g.restore(); }
    // ---- 光照 ----
    lightMap(g, q, '#4e545e', [
      { x: 960, y: 260, r: 1100, ry: 760, c: '#eaf2ff', i: 0.55, fall: 0.35 },
      { x: 700, y: 120, r: 520, ry: 420, c: '#f0f6ff', i: 0.35 },
      { x: 1220, y: 120, r: 520, ry: 420, c: '#f0f6ff', i: 0.35 },
      { x: 960, y: 860, r: 520, ry: 220, c: '#f4f8ff', i: 0.25, q: 1 },
      { dark: floorQuad(R, 1290, 1380, 1.56, 2.4), a: 0.15 },
      { x: 1700, y: 600, r: 500, ry: 500, c: '#dfe8f4', i: 0.15, q: 1 }
    ]);
    fluoGlow(g, q, F1, 0.4); fluoGlow(g, q, F2, 0.4);
    if (q.light >= 1) { K.glow(g, 700, 60, 220, '#e8f4ff', 0.18); K.glow(g, 1220, 60, 220, '#e8f4ff', 0.18); }
    // 踏板红框上的反光
    if (q.light >= 2) K.pool(g, 960, 880, 300, 50, '#ffe8e8', 0.05);
    dust(g, q, 4611, 26, 700, 100, 520, 500, '#eef2fa', 0.22);
    void N;
    finish(g, q, { vig: 0.5 });
  }
  DM.HDBG.def('execution_room', {
    draw: function (g, q) { drawExecution(g, q); },
    lights: [LT(700, 60, 260, '#eaf2ff', 0.45, 0.04, 'lamp'), LT(1220, 60, 260, '#eaf2ff', 0.45, 0.04, 'lamp')],
    key: { x: 0, color: '#e8eef6', amb: '#3a3e4a', rim: 0.3 },
    outdoor: false
  });

  /* ================================================================
   * 按钮室 button_room —— 狭窄的房间：墙上并排三个大按钮（黑色、铜框），上方一盏红灯；
   * 旧电线管与电磁锁的配电箱；小窗望得见执行室。variant clock：墙上挂着杜鹃钟，电线接进配电箱
   * ================================================================ */
  // 小窗里看到的执行室（亮、冷）
  function execPeek(g, q, x, y, w, h) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = K.lin(g, 0, y, 0, y + h, ['#c8ccca', '#b4b8b6']); g.fillRect(x, y, w, h);
    // 对面墙的墙裙与地面
    rect(g, x, y + h * 0.62, w, h * 0.38, '#8a948e'); rect(g, x, y + h * 0.62, w, 3, '#5a645e');
    fillP(g, [x, y + h * 0.9, x + w, y + h * 0.9, x + w, y + h, x, y + h], '#6a726e');
    // 远处立会室的玻璃（暗）
    rect(g, x + w * 0.5, y + h * 0.14, w * 0.6, h * 0.36, '#1e2228'); rect(g, x + w * 0.5, y + h * 0.14, w * 0.6, 3, '#8a908e');
    // 垂下的绳与踏板的红框一角
    seg(g, x + w * 0.36, y, x + w * 0.36, y + h * 0.64, 3, '#8a7a5a');
    g.beginPath(); g.ellipse ? g.ellipse(x + w * 0.36, y + h * 0.72, 9, 15, 0, 0, TAU) : g.arc(x + w * 0.36, y + h * 0.72, 12, 0, TAU); stroke(g, 3, '#8a7a5a');
    fillP(g, [x + w * 0.1, y + h * 0.93, x + w * 0.62, y + h * 0.93, x + w * 0.66, y + h, x + w * 0.06, y + h], '#8c1c1a');
    fillP(g, [x + w * 0.14, y + h * 0.95, x + w * 0.58, y + h * 0.95, x + w * 0.6, y + h, x + w * 0.12, y + h], '#5e6662');
    g.restore();
  }
  function drawButtonRoom(g, q, v) {
    setKey(0.3);
    var clock = v === 'clock';
    var R = PR(960, 440, 60, 40, 1860, 830), rnd = K.rng(4701);
    shell(g, q, R, {
      back: { col: '#b8bab4', t: TX.wallW, over: TX.stain, overA: 0.25 }, side: { col: '#a8aaa4', t: TX.wallW },
      ceil: { col: '#9a9c98', t: TX.wallW }, sideL: 0.45, sideR: 0.45
    });
    // 墙裙
    var wv = 0.7, wy = lerp(R.by, R.by1, wv);
    g.beginPath(); g.rect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy); texFill(g, q, '#5e6a64', TX.wallG);
    rect(g, R.bx, wy, R.bx1 - R.bx, R.by1 - wy, lo(0.22));
    sideBand(g, q, R, 'L', wv, 1, '#5e6a64', TX.wallG, lo(0.3)); sideBand(g, q, R, 'R', wv, 1, '#5e6a64', TX.wallG, lo(0.3));
    rect(g, R.bx, wy - 4, R.bx1 - R.bx, 6, '#3e4842');
    rect(g, R.bx, R.by1 - 14, R.bx1 - R.bx, 14, '#2a302c');
    // 墙面的剥落（灰泥掉了一块，露出砖）
    if (q.model >= 1) {
      var px = 230, py = 600;
      g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(px + 60, py - 20, px + 120, py + 6, px + 130, py + 40); g.bezierCurveTo(px + 100, py + 66, px + 30, py + 70, px - 6, py + 44); g.closePath();
      texFill(g, q, '#6e3a2c', TX.brick, 0, 0, 0.5, 0.5); g.fillStyle = 'rgba(90,96,92,0.45)'; g.fill(); g.strokeStyle = 'rgba(200,204,196,0.5)'; g.lineWidth = 2; g.stroke();
      g.save(); g.clip(); K.ao(g, px - 10, py - 24, 150, 100, 14, 0.5); g.restore();
    }
    // ---- 小窗（锚点 80-440, 240-480）：望得见执行室 ----
    var WX = 100, WY = 262, WW = 320, WH = 196;
    if (q.light >= 1) softRect(g, WX - 18, WY - 14, WW + 36, WH + 34, 10, 0.3);
    rect(g, WX - 18, WY - 18, WW + 36, WH + 36, '#6a6e6a'); bevel(g, WX - 18, WY - 18, WW + 36, WH + 36, 6, 0.18, 0.45);
    execPeek(g, q, WX, WY, WW, WH);
    glowOn(g, function () { g.fillStyle = K.lin(g, WX, WY, WX + WW, WY + WH, ['rgba(220,232,244,0.16)', 'rgba(220,232,244,0.02)', 'rgba(220,232,244,0.1)']); g.fillRect(WX, WY, WW, WH); });
    // 铁丝网玻璃的网格
    if (q.model >= 1) { g.save(); g.beginPath(); g.rect(WX, WY, WW, WH); g.clip(); g.strokeStyle = 'rgba(60,64,62,0.35)'; g.lineWidth = 1; for (var gx = WX; gx < WX + WW; gx += 18) { g.beginPath(); g.moveTo(gx, WY); g.lineTo(gx, WY + WH); g.stroke(); } for (var gy = WY; gy < WY + WH; gy += 18) { g.beginPath(); g.moveTo(WX, gy); g.lineTo(WX + WW, gy); g.stroke(); } g.restore(); }
    rect(g, WX - 24, WY + WH + 14, WW + 48, 12, '#7a7e7a'); rect(g, WX - 24, WY + WH + 24, WW + 48, 4, lo(0.35));
    // ---- 电线管（锚点 1320-1440, 0-400）：从天花下来，弯进配电箱 ----
    (function () {
      var pipes = [[1350, 16], [1396, 14]];
      for (var i = 0; i < pipes.length; i++) {
        var px = pipes[i][0], pw = pipes[i][1], turnY = 350 + i * 28;
        if (q.light >= 1) { g.save(); g.globalAlpha = 0.25; rect(g, px + 8, 0, pw, turnY, '#000'); g.restore(); }
        g.fillStyle = cylGrad(g, px, pw, '#7a7e7c'); g.fillRect(px, 0, pw, turnY - 20);
        // 弯头
        g.beginPath(); g.moveTo(px, turnY - 20); g.quadraticCurveTo(px, turnY + pw, px + 40, turnY + pw); g.lineTo(px + 40, turnY); g.quadraticCurveTo(px + pw, turnY, px + pw, turnY - 20); g.closePath();
        g.fillStyle = '#6a6e6c'; g.fill();
        g.fillStyle = vcylGrad(g, turnY, pw, '#7a7e7c'); g.fillRect(px + 40, turnY, 1460 - px - 40, pw);
        // 管卡
        for (var c = 0; c < 3; c++) { var cy = 60 + c * 110; rect(g, px - 5, cy, pw + 10, 9, '#4a4e4c'); rivet(g, px - 2, cy + 4.5, 2.5); rivet(g, px + pw + 2, cy + 4.5, 2.5); }
      }
      // 从按钮面板接出的横管
      g.fillStyle = vcylGrad(g, 480, 14, '#7a7e7c'); g.fillRect(1310, 480, 60, 14);
      g.fillStyle = cylGrad(g, 1362, 14, '#7a7e7c'); g.fillRect(1362, 390, 14, 104);
      rect(g, 1356, 474, 26, 26, '#5a5e5c');
    })();
    // ---- 配电箱 / 电磁锁（锚点 1440-1720, 320-680）----
    var PB = { x: 1452, y: 330, w: 256, h: 340 };
    (function () {
      var x = PB.x, y = PB.y, w = PB.w, h = PB.h;
      if (q.light >= 1) softRect(g, x + 10, y + 12, w, h, 16, 0.45);
      g.beginPath(); g.rect(x, y, w, h); texFill(g, q, '#7a827c', TX.steelV);
      g.fillStyle = K.lin(g, x, 0, x + w, 0, [hi(0.12), lo(0.05), lo(0.3)]); g.fillRect(x, y, w, h);
      bevel(g, x, y, w, h, 7, 0.2, 0.5);
      // 门缝与门
      groove(g, x + 14, y + 14, w - 28, h - 28, 3, 0.45);
      // 百叶
      for (var l = 0; l < 6; l++) { var ly = y + 44 + l * 14; rect(g, x + 40, ly, w - 80, 6, '#2a2e2c'); rect(g, x + 40, ly, w - 80, 2, hi(0.25)); }
      // 铭牌
      rect(g, x + 50, y + 146, w - 100, 40, '#d8d4c4'); rect(g, x + 50, y + 146, w - 100, 40, lo(0.06));
      txt(g, '電磁錠  制御盤', x + w / 2, y + 160, 15, '#2a2a2a', { weight: 'bold' });
      txt(g, '取扱注意', x + w / 2, y + 177, 11, '#8a1a18');
      // 指示灯（绿，亮着）与钥匙孔
      circle(g, x + w / 2 - 40, y + 220, 11, '#1a1c1a'); circle(g, x + w / 2 - 40, y + 220, 7, '#4ad070');
      circle(g, x + w / 2, y + 220, 11, '#1a1c1a'); circle(g, x + w / 2, y + 220, 7, '#5a1a18');
      circle(g, x + w / 2 + 40, y + 220, 11, '#1a1c1a'); circle(g, x + w / 2 + 40, y + 220, 7, '#3a3a20');
      g.fillStyle = metalGrad(g, x + w - 48, 0, x + w - 26, 0, '#c8ccc8'); K.rr(g, x + w - 48, y + h / 2 - 34, 22, 68, 4); g.fill();
      circle(g, x + w - 37, y + h / 2 + 14, 4, '#1a1a1a');
      // 黄黑警示条（底部）
      if (q.model >= 1) {
        g.save(); g.beginPath(); g.rect(x + 20, y + h - 52, w - 40, 22); g.clip(); rect(g, x + 20, y + h - 52, w - 40, 22, '#c8a020');
        for (var sx = x; sx < x + w + 40; sx += 26) fillP(g, [sx, y + h - 30, sx + 13, y + h - 30, sx + 35, y + h - 52, sx + 22, y + h - 52], '#1a1a1a');
        g.restore(); rect(g, x + 20, y + h - 52, w - 40, 22, lo(0.15));
      }
      // 往下接到地面的管（通往踏板机构）
      g.fillStyle = cylGrad(g, x + w / 2 - 12, 24, '#6a6e6c'); g.fillRect(x + w / 2 - 12, y + h, 24, R.by1 - y - h + 6);
    })();
    // ---- 按钮面板（锚点 600-1320, 400-600）----
    var BP = { x: 606, y: 404, w: 708, h: 192 }, BTN = [];
    (function () {
      var x = BP.x, y = BP.y, w = BP.w, h = BP.h;
      if (q.light >= 1) softRect(g, x + 8, y + 12, w, h, 16, 0.5);
      // 木底板
      g.beginPath(); g.rect(x - 14, y - 14, w + 28, h + 28); texFill(g, q, '#3a2414', TX.teakH); bevel(g, x - 14, y - 14, w + 28, h + 28, 5, 0.18, 0.5);
      // 钢面板（奶油色烤漆）
      g.fillStyle = K.lin(g, 0, y, 0, y + h, ['#d6d2c4', '#bcb8aa']); g.fillRect(x, y, w, h);
      if (q.tex > 0) { g.beginPath(); g.rect(x, y, w, h); texOver(g, q, TX.mottle, 'multiply', 0.12); }
      bevel(g, x, y, w, h, 4, 0.3, 0.35);
      for (var r = 0; r < 4; r++) rivet(g, r % 2 ? x + w - 14 : x + 14, r < 2 ? y + 14 : y + h - 14, 4);
      // 三个按钮（中心 720 / 960 / 1200，y 500）
      for (var b = 0; b < 3; b++) {
        var cx = 720 + b * 240, cy = 500, rb = 66;
        if (q.light >= 1) { circle(g, cx + 5, cy + 8, rb + 6, lo(0.25)); }
        // 铜框（方座 + 圆环）
        g.fillStyle = brassGrad(g, cx - rb - 8, cy - rb - 8, cx + rb + 8, cy + rb + 8); K.rr(g, cx - rb - 8, cy - rb - 8, (rb + 8) * 2, (rb + 8) * 2, 10); g.fill();
        if (q.tex > 0) { K.rr(g, cx - rb - 8, cy - rb - 8, (rb + 8) * 2, (rb + 8) * 2, 10); texOver(g, q, TX.mottle, 'multiply', 0.25); }
        circle(g, cx, cy, rb, '#5a4416');
        g.fillStyle = K.rad(g, cx - rb * 0.3, cy - rb * 0.3, rb * 0.2, rb, ['#f4dc90', '#b8903e', '#6a4c14']); circle(g, cx, cy, rb - 4, g.fillStyle);
        circle(g, cx, cy, rb - 16, '#2a1e08');
        // 黑色按钮（略凸）
        g.fillStyle = K.rad(g, cx - 14, cy - 16, 4, rb - 18, ['#4a4a4e', '#1a1a1c', '#0a0a0c']); circle(g, cx, cy, rb - 19, g.fillStyle);
        if (q.light >= 1) { g.beginPath(); g.arc(cx, cy, rb - 26, PI * 1.05, PI * 1.55); stroke(g, 5, 'rgba(255,255,255,0.16)'); circle(g, cx - 16, cy - 18, 7, 'rgba(255,255,255,0.2)'); }
        // 四角螺丝
        for (var s2 = 0; s2 < 4; s2++) { var sx = cx + (s2 % 2 ? 1 : -1) * (rb - 2), sy = cy + (s2 < 2 ? -1 : 1) * (rb - 2); circle(g, sx, sy, 4.5, '#6a5020'); seg(g, sx - 3, sy, sx + 3, sy, 1.2, '#2a1e08'); }
        BTN.push([cx, cy]);
      }
      // 面板下沿的铭牌（空白的小铜牌）
      if (q.model >= 1) for (var p = 0; p < 3; p++) { var nx = 720 + p * 240; g.fillStyle = brassGrad(g, nx - 30, 0, nx + 30, 0); g.fillRect(nx - 30, y + h + 22, 60, 16); rivet(g, nx - 24, y + h + 30, 2); rivet(g, nx + 24, y + h + 30, 2); }
    })();
    // ---- 红灯（锚点 900-1020, 240-320）----
    (function () {
      var cx = 960, cy = 284;
      if (q.light >= 1) softRect(g, cx - 50 + 6, cy - 40 + 8, 100, 80, 10, 0.4);
      rect(g, cx - 54, cy - 38, 108, 76, '#2a2c2a'); bevel(g, cx - 54, cy - 38, 108, 76, 4, 0.2, 0.5);
      rivet(g, cx - 44, cy - 28, 3); rivet(g, cx + 44, cy - 28, 3); rivet(g, cx - 44, cy + 28, 3); rivet(g, cx + 44, cy + 28, 3);
      // 红色玻璃罩（熄着）
      g.fillStyle = K.rad(g, cx - 10, cy - 12, 3, 32, ['#e06a5a', '#9a1a16', '#4a0806']); circle(g, cx, cy, 30, g.fillStyle);
      // 护网
      g.save(); g.lineWidth = 2.5; g.strokeStyle = '#1a1a1a';
      for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * 12, cy - 30); g.quadraticCurveTo(cx + i * 15, cy, cx + i * 12, cy + 30); g.stroke(); }
      g.beginPath(); g.arc(cx, cy, 31, 0, TAU); g.stroke(); g.restore();
      if (q.light >= 1) circle(g, cx - 12, cy - 14, 7, 'rgba(255,230,220,0.45)');
      // 电线从红灯上方进管
      g.fillStyle = cylGrad(g, cx - 6, 12, '#6a6e6c'); g.fillRect(cx - 6, R.by, 12, cy - 38 - R.by);
    })();
    // ---- variant clock：杜鹃钟（锚点 560-800, 40-360）+ 牵进配电箱的电线 ----
    var CK = null;
    if (clock) {
      CK = cuckooClock(g, q, 680, 52, 0.92, { chains: [70, 52], hh: 9, mm: 30 });
      // 挂钉
      circle(g, 680, 60, 4, '#2a2a2a');
      // 电线：从钟底右侧出来，沿墙用骑马钉固定，接进配电箱
      var wpts = [744, 222, 772, 330, 800, 372, 1340, 372, 1420, 384, 1452, 420];
      g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(wpts[0], wpts[1]); g.quadraticCurveTo(wpts[2], wpts[3], wpts[4], wpts[5]); g.lineTo(wpts[6], wpts[7]); g.quadraticCurveTo(wpts[8], wpts[9], wpts[10], wpts[11]);
      if (q.light >= 1) { g.save(); g.translate(3, 5); stroke(g, 5, lo(0.3)); g.restore(); }
      stroke(g, 5, '#d8d8d2'); g.beginPath(); g.moveTo(800, 370); g.lineTo(1340, 370); stroke(g, 1.5, hi(0.5));
      g.restore();
      if (q.model >= 1) for (var st = 0; st < 7; st++) { var sx = 840 + st * 76; rect(g, sx - 6, 367, 12, 10, '#8a8a86'); }
      // 配电箱侧面的接线孔（新开的，周围有划痕）
      circle(g, 1456, 420, 8, '#1a1a1a'); if (q.model >= 1) { seg(g, 1450, 404, 1470, 410, 1, 'rgba(230,230,230,0.5)'); seg(g, 1452, 432, 1468, 428, 1, 'rgba(230,230,230,0.4)'); }
    } else if (q.model >= 1) {
      // 原来挂东西的痕迹：墙上一块颜色略浅的方形与一枚钉子
      rect(g, 610, 90, 140, 200, 'rgba(255,255,250,0.05)'); circle(g, 680, 76, 3.5, '#3a3a3a');
    }
    // ---- 吊灯（搪瓷罩）----
    var LP = { x: 1150, y: 150 };
    (function () {
      seg(g, LP.x, 0, LP.x, LP.y - 30, 2.5, '#18181a');
      g.beginPath(); g.moveTo(LP.x - 12, LP.y - 32); g.quadraticCurveTo(LP.x - 70, LP.y - 20, LP.x - 84, LP.y + 10); g.lineTo(LP.x + 84, LP.y + 10); g.quadraticCurveTo(LP.x + 70, LP.y - 20, LP.x + 12, LP.y - 32); g.closePath();
      g.fillStyle = K.lin(g, LP.x - 84, 0, LP.x + 84, 0, ['#1e2a24', '#4a6a58', '#2a3a32', '#121a16']); g.fill();
      ell(g, LP.x, LP.y + 10, 84, 12, '#e8e4d8'); ell(g, LP.x, LP.y + 8, 30, 8, '#fff8e0');
    })();
    // ---- 地面：水泥 + 按钮前的黑色橡胶垫 ----
    slabFloor(g, q, R, { far: '#5e6062', near: '#8a8c8e', t: TX.concF, ta: 0.6, joints: 160 });
    shellAO(g, q, R, 0.45);
    (function () {
      var mat = floorQuad(R, 600, 1320, 1.04, 1.3);
      K.poly(g, mat); g.fillStyle = '#1c1e1e'; g.fill();
      if (q.model >= 1) { g.save(); K.poly(g, mat); g.clip(); for (var X = 610; X < 1320; X += 22) { var a = R.fp(X, 1.04), b = R.fp(X, 1.3); seg(g, a[0], a[1], b[0], b[1], 2.5, 'rgba(70,72,72,0.6)'); } g.restore(); }
      var e0 = R.fp(600, 1.3), e1 = R.fp(1320, 1.3); seg(g, e0[0], e0[1], e1[0], e1[1], 3, 'rgba(90,92,92,0.7)');
      // 三双磨损的鞋印（在按钮前）
      if (q.model >= 1) for (var f = 0; f < 3; f++) { var c = R.fp(720 + f * 240, 1.16); ell(g, c[0], c[1], 46, 9, 'rgba(60,62,62,0.5)'); }
    })();
    // ---- 光照 ----
    lightMap(g, q, '#3c3e48', [
      { x: 1150, y: 260, r: 900, ry: 640, c: '#ffe2b0', i: 0.5, fall: 0.32 },
      { x: 1150, y: 880, r: 520, ry: 180, c: '#ffe2b0', i: 0.3 },
      { x: 260, y: 360, r: 420, ry: 360, c: '#dfe8f4', i: 0.32, q: 1 },
      { x: 960, y: 500, r: 520, ry: 260, c: '#fff0d8', i: 0.18, q: 1 }
    ]);
    if (q.light >= 1) { K.glow(g, LP.x, LP.y + 12, 300, '#ffd8a0', 0.18); }
    glowOn(g, function () { ell(g, LP.x, LP.y + 10, 70, 8, 'rgba(255,248,220,0.45)'); });
    // 窗光
    if (q.light >= 1) K.glow(g, WX + WW / 2, WY + WH / 2, 260, '#dfe8f4', 0.12);
    shaft(g, q, [WX + 40, WY + WH, WX + WW - 20, WY + WH, WX + WW + 160, R.by1 + 140, WX + 120, R.by1 + 140], '#dfe8f4', 0.05, 0, WY + WH, 0, R.by1 + 140);
    // 按钮上的铜框高光
    if (q.light >= 2) for (var b2 = 0; b2 < BTN.length; b2++) K.glow(g, BTN[b2][0] - 20, BTN[b2][1] - 26, 50, '#ffe0a0', 0.12);
    // 配电箱的绿灯
    if (q.light >= 1) K.glow(g, PB.x + PB.w / 2 - 40, PB.y + 220, 30, '#60ff90', 0.35);
    dust(g, q, 4711, 30, 900, 150, 600, 600, '#f0e8d8', 0.25);
    void CK; void rnd;
    finish(g, q, { vig: 0.6 });
  }
  DM.HDBG.def('button_room', {
    draw: function (g, q, v) { drawButtonRoom(g, q, v); },
    lights: [LT(1150, 160, 300, '#ffe0b0', 0.5, 0.04, 'lamp'), LT(260, 360, 200, '#dfe8f4', 0.3, 0, 'window'), LT(1412, 550, 30, '#60ff90', 0.25, 0.1, 'glow')],
    key: { x: 0.35, color: '#f0dcc0', amb: '#30323e', rim: 0.35 },
    outdoor: false
  });

  /* ================================================================
   * 立会室 viewing_room —— 一排排长椅，正面一面大玻璃窗（深色帘子拉到一边），
   * 玻璃那边是灯火通明的执行室：垂下的旧绳与红框的踏板
   * ================================================================ */
  // 玻璃那边的执行室（明亮、冷）
  function execThroughGlass(g, q, x, y, w, h) {
    var vx = 960, vy = 360, bx = 600, by = 196, bx1 = 1320, by1 = 470;
    function P(X, Y, k) { return [vx + (X - vx) * k, vy + (Y - vy) * k]; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    // 天花、侧墙、后墙、地面
    var KF = 4;
    function face(pts, col, t, sh) { K.poly(g, pts); texFill(g, q, col, t); if (sh) { K.poly(g, pts); g.fillStyle = sh; g.fill(); } }
    face([bx, by, bx1, by].concat(P(bx1, by, KF), P(bx, by, KF)), '#c4c8c6', TX.wallW, K.lin(g, 0, y, 0, by, [lo(0.3), lo(0.05)]));
    face([bx, by].concat(P(bx, by, KF), P(bx, by1, KF), [bx, by1]), '#bcc0bc', TX.wallW, K.lin(g, x, 0, bx, 0, [lo(0.25), lo(0.02)]));
    face([bx1, by].concat(P(bx1, by, KF), P(bx1, by1, KF), [bx1, by1]), '#bcc0bc', TX.wallW, K.lin(g, bx1, 0, x + w, 0, [lo(0.02), lo(0.25)]));
    face([bx, by, bx1, by, bx1, by1, bx, by1], '#c8ccc8', TX.wallW);
    // 墙裙
    var wy = lerp(by, by1, 0.66);
    rect(g, bx, wy, bx1 - bx, by1 - wy, '#8a968e'); rect(g, bx, wy - 3, bx1 - bx, 4, '#5a645e');
    var l0 = P(bx, wy, KF), l1 = P(bx, by1, KF); fillP(g, [bx, wy, l0[0], l0[1], l1[0], l1[1], bx, by1], '#7e8a82');
    var r0 = P(bx1, wy, KF), r1 = P(bx1, by1, KF); fillP(g, [bx1, wy, r0[0], r0[1], r1[0], r1[1], bx1, by1], '#7e8a82');
    // 后墙：前室的门（蓝帘）与按钮室的门
    rect(g, 660, 300, 80, 170, '#2a4a7a'); for (var f = 0; f < 4; f++) rect(g, 660 + f * 20, 300, 9, 170, lo(0.25)); rect(g, 652, 292, 96, 8, '#6a706c');
    rect(g, 1170, 306, 92, 164, '#6a7670'); rect(g, 1166, 302, 100, 168, lo(0.08)); circle(g, 1184, 392, 4, '#b8bcc0');
    // 后墙的换气格栅
    rect(g, 780, 226, 100, 36, '#9aa09e'); for (var vg = 1; vg < 5; vg++) rect(g, 786, 226 + vg * 7, 88, 3, lo(0.4));
    // 地面（油毡）
    face([bx, by1, bx1, by1].concat(P(bx1, by1, KF), P(bx, by1, KF)), '#7a827e', TX.lino, K.lin(g, 0, by1, 0, y + h, [lo(0.3), lo(0)]));
    // 红框的踏板
    var tk0 = 1.45, tk1 = 2.18;
    function fq(X0, X1, k0, k1) { var a = P(X0, by1, k0), b = P(X1, by1, k0), c = P(X1, by1, k1), d = P(X0, by1, k1); return [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]]; }
    fillP(g, fq(828, 1092, tk0 - 0.08, tk1 + 0.2), '#841a18');
    fillP(g, fq(860, 1060, tk0, tk1), '#646c68');
    var m0 = P(960, by1, tk0), m1 = P(960, by1, tk1); seg(g, m0[0], m0[1], m1[0], m1[1], 1.5, '#141010');
    // 日光灯
    var lA = P(780, by, 1.25), lB = P(1140, by, 1.25);
    rect(g, lA[0] - 70, lA[1] - 6, 140, 10, '#f4faff'); rect(g, lB[0] - 70, lB[1] - 6, 140, 10, '#f4faff');
    // 天花的铁环（在玻璃上沿之外）垂下的旧绳
    var ropeTop = y - 4, knot = 404, loopTop = 426, loopBot = 482;
    rope(g, q, [960, ropeTop, 960.5, (ropeTop + knot) / 2, 961, knot], 6);
    rect(g, 955, knot, 12, loopTop - knot, '#8a7854'); for (var t2 = 0; t2 < 4; t2++) rect(g, 955, knot + t2 * 5.5, 12, 1.5, lo(0.35));
    var lp = []; for (var i = 0; i <= 30; i++) { var a = i / 30 * TAU, c = Math.cos(a); lp.push(961 + Math.sin(a) * 34 * Math.pow((1 - c) * 0.5, 0.55), loopTop + (1 - c) * 0.5 * (loopBot - loopTop)); }
    rope(g, q, lp, 5);
    // 绳在地上的影子
    if (q.light >= 1) { g.save(); g.globalAlpha = 0.14; ell(g, 980, 562, 30, 7, '#000'); g.restore(); }
    // 冷光
    glowOn(g, function () { g.fillStyle = K.rad(g, 960, 230, 20, 520, ['rgba(240,248,255,0.12)', 'rgba(240,248,255,0)']); g.fillRect(x, y, w, h); });
    g.restore();
  }
  // 长椅（从后面看）：X0..X1 后墙坐标，k 靠背所在深度
  function benchBack(g, q, R, X0, X1, k, o) {
    o = o || {};
    var col = o.col || '#3a2a1c', base = R.by1;
    function P(X, h, kk) { return R.p(X, base - h, kk); }
    var kS = k * 0.93;   // 座面往前（更远）
    if (q.light >= 1) { var c0 = P((X0 + X1) / 2, 0, (k + kS) / 2); K.contact(g, c0[0], c0[1], (X1 - X0) * k * 0.55, 20 * k, 0.55); }
    // 腿（远）
    var legs = [X0 + 30, X1 - 30];
    for (var i = 0; i < legs.length; i++) { var a = P(legs[i], 96, kS), b = P(legs[i], 0, kS), lw = 12 * kS; rect(g, a[0] - lw / 2, a[1], lw, b[1] - a[1], K.shade(col, -0.5)); }
    // 座面
    var s0 = P(X0, 100, k), s1 = P(X1, 100, k), s2 = P(X1, 100, kS * 0.95), s3 = P(X0, 100, kS * 0.95);
    var seat = [s0[0], s0[1], s1[0], s1[1], s2[0], s2[1], s3[0], s3[1]];
    K.poly(g, seat); texFill(g, q, col, TX.oakH); fillP(g, seat, warm(0.06));
    // 腿（近，靠背立柱一直到顶）
    for (var j = 0; j < legs.length; j++) {
      var a2 = P(legs[j], 196, k), b2 = P(legs[j], 0, k), lw2 = 14 * k;
      g.beginPath(); g.rect(a2[0] - lw2 / 2, a2[1], lw2, b2[1] - a2[1]); texFill(g, q, col, TX.teak);
      rect(g, a2[0] - lw2 / 2, a2[1], lw2, b2[1] - a2[1], lo(0.3));
    }
    // 靠背两块横板
    var boards = [[150, 196], [112, 138]];
    for (var b = 0; b < boards.length; b++) {
      var t = P(X0 - 12, boards[b][1], k), u = P(X1 + 12, boards[b][0], k);
      g.beginPath(); g.rect(t[0], t[1], u[0] - t[0], u[1] - t[1]); texFill(g, q, col, TX.teakH);
      g.fillStyle = K.lin(g, 0, t[1], 0, u[1], [lo(0.1), lo(0.45)]); g.fillRect(t[0], t[1], u[0] - t[0], u[1] - t[1]);
      // 顶边的轮廓光（来自玻璃那边）
      if (q.light >= 1) { glowOn(g, function () { rect(g, t[0], t[1] - 1, u[0] - t[0], 2.5, K.rgba(o.rim || '#cfe0f0', 0.5)); }); }
    }
    // 下横撑
    var h0 = P(X0, 30, k), h1 = P(X1, 30, k); rect(g, h0[0], h0[1], h1[0] - h0[0], 8 * k, K.shade(col, -0.4));
  }
  function drawViewing(g, q) {
    setKey(0);
    var R = PR(960, 470, 150, 60, 1770, 780), rnd = K.rng(4801);
    shell(g, q, R, {
      back: { col: '#3a3c40', t: TX.wallD }, side: { col: '#2e2a26', t: TX.panel },
      ceil: { col: '#3a3a3c', t: TX.wallD }, sideL: 0.55, sideR: 0.55
    });
    // 侧墙的护墙板分格
    if (q.model >= 1) for (var sd = 0; sd < 2; sd++) for (var pz = 0; pz < 4; pz++) {
      var xa = sd ? R.bx1 + 30 + pz * 40 : R.bx - 30 - pz * 40, xb = sd ? xa + 30 : xa - 30;
      K.poly(g, sideQuad(R, sd ? 'R' : 'L', xa, xb, 0.15, 0.9)); stroke(g, 2, lo(0.35));
    }
    // ---- 大玻璃（锚点 240-1680, 120-640）----
    var GX = 252, GY = 132, GW = 1416, GH = 500;
    rect(g, GX - 20, GY - 20, GW + 40, GH + 40, '#1c1e20'); bevel(g, GX - 20, GY - 20, GW + 40, GH + 40, 6, 0.08, 0.5);
    execThroughGlass(g, q, GX, GY, GW, GH);
    // 玻璃的反光（映出立会室这一侧的暗影与长椅）
    glowOn(g, function () {
      g.save(); g.beginPath(); g.rect(GX, GY, GW, GH); g.clip();
      g.fillStyle = K.lin(g, GX, GY, GX + GW, GY + GH, ['rgba(180,200,220,0.08)', 'rgba(180,200,220,0.0)', 'rgba(180,200,220,0.06)']); g.fillRect(GX, GY, GW, GH);
      if (q.light >= 1) {
        fillP(g, [GX + 820, GY, GX + 960, GY, GX + 840, GY + GH, GX + 700, GY + GH], 'rgba(220,232,244,0.05)');
        fillP(g, [GX + 1010, GY, GX + 1040, GY, GX + 920, GY + GH, GX + 890, GY + GH], 'rgba(220,232,244,0.05)');
      }
      g.restore();
    });
    // 中梃（两根，避开中央）
    for (var mu = 1; mu < 3; mu++) { var mx = GX + GW * mu / 3; rect(g, mx - 6, GY, 12, GH, '#141618'); rect(g, mx - 6, GY, 2, GH, hi(0.12)); }
    // ---- 深色的帘子（锚点 240-720，收在左侧；右端也收着一小束）----
    curtain(g, q, 236, 112, 470, 536, { col: '#1e2230', t: TX.navyF, folds: M(q, 6, 9, 12), seed: 4802, rodCol: '#3a3a3c' });
    curtain(g, q, 1640, 112, 70, 536, { col: '#1e2230', t: TX.navyF, folds: 3, rod: false, seed: 4803 });
    // 帘杆通长
    g.fillStyle = vcylGrad(g, 98, 12, '#4a4a4c'); g.fillRect(220, 98, 1500, 12);
    // 帘子边缘被玻璃那边的光照亮
    if (q.light >= 1) glowOn(g, function () { g.fillStyle = K.lin(g, 680, 0, 708, 0, ['rgba(200,220,240,0)', 'rgba(200,220,240,0.22)']); g.fillRect(680, 112, 28, 536); });
    // 窗台
    rect(g, GX - 30, GY + GH + 18, GW + 60, 16, '#2a2622'); rect(g, GX - 30, GY + GH + 18, GW + 60, 3, hi(0.18)); rect(g, GX - 30, GY + GH + 34, GW + 60, 6, lo(0.5));
    // ---- 地面：深色的地毯 ----
    slabFloor(g, q, R, { far: '#24221e', near: '#3a3630', t: TX.wine, ta: 0.6 });
    shellAO(g, q, R, 0.5);
    // 玻璃投到地上的光
    if (q.light >= 1) {
      var fl0 = R.fp(260, 1.0), fl1 = R.fp(1660, 1.0), fl2 = R.fp(1800, 1.5), fl3 = R.fp(500, 1.5);
      glowOn(g, function () { K.poly(g, [fl0[0], fl0[1], fl1[0], fl1[1], fl2[0], fl2[1], fl3[0], fl3[1]]); g.fillStyle = K.lin(g, 0, fl0[1], 0, fl2[1], ['rgba(190,210,230,0.12)', 'rgba(190,210,230,0)']); g.fill(); });
    }
    // ---- 长椅（锚点 160-1760, 720-960）：两排 ----
    benchBack(g, q, R, 380, 900, 1.24, { col: '#6a5038' }); benchBack(g, q, R, 1020, 1540, 1.24, { col: '#6a5038' });
    benchBack(g, q, R, 330, 890, 1.56, { col: '#6a5038' }); benchBack(g, q, R, 1030, 1590, 1.56, { col: '#6a5038' });
    // 天花上熄着的灯
    bowlLamp(g, q, 960, 30, 46, { off: true });
    // ---- 光照：主要来自玻璃那边 ----
    lightMap(g, q, '#363844', [
      { x: 960, y: 380, r: 1000, ry: 520, c: '#d8e4f0', i: 0.6, fall: 0.4 },
      { x: 960, y: 820, r: 1100, ry: 340, c: '#c8d4e2', i: 0.5 },
      { lin: [0, 0, W, 0], stops: [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(40,50,60,0.1)'], [1, 'rgba(0,0,0,0)']] }
    ]);
    // 玻璃本身在光照后再提亮（它是光源）
    glowOn(g, function () { g.fillStyle = K.lin(g, 0, GY, 0, GY + GH, ['rgba(210,226,242,0.12)', 'rgba(210,226,242,0.04)']); g.fillRect(708, GY, GX + GW - 708 - 30, GH); });
    if (q.light >= 1) K.glow(g, 1120, 380, 700, '#dfe8f4', 0.08);
    shaft(g, q, [720, 300, 1640, 300, 1900, 1080, 500, 1080], '#d8e4f0', 0.04, 0, 400, 0, 1080);
    dust(g, q, 4811, 22, 720, 200, 900, 500, '#e8f0fa', 0.16);
    void rnd;
    finish(g, q, { vig: 0.62 });
  }
  DM.HDBG.def('viewing_room', {
    draw: function (g, q) { drawViewing(g, q); },
    lights: [LT(1120, 380, 520, '#dfe8f4', 0.45, 0, 'window')],
    key: { x: 0, color: '#d8e4f0', amb: '#24262e', rim: 0.7 },
    outdoor: false
  });

  /* ================================================================
   * 刑场地下室 gallows_basement —— 活板正下方的水泥房间：天花板上的方形活板（从下面看）、垂下的绳头；
   * 地上的排水沟、墙边一口白木棺、后墙矮矮的铁门（搬出口，带门闩）、通往上面的水泥楼梯
   * ================================================================ */
  function drawBasement(g, q) {
    setKey(-0.4);
    var R = PR(960, 450, 190, 150, 1730, 840), rnd = K.rng(4901);
    shell(g, q, R, {
      back: { col: '#7a7a76', t: TX.conc, over: TX.stain, overA: 0.16 }, side: { col: '#70706c', t: TX.conc, over: TX.stain, overA: 0.14 },
      ceil: { col: '#5a5a5a', t: TX.concD }, sideL: 0.5, sideR: 0.45
    });
    // 墙脚的潮湿带（颜色深一截）与模板接缝
    g.fillStyle = K.lin(g, 0, R.by1 - 160, 0, R.by1, ['rgba(30,34,32,0)', 'rgba(30,34,32,0.4)']); g.fillRect(R.bx, R.by1 - 160, R.bx1 - R.bx, 160);
    var dl = sideQuad(R, 'L', R.bx, -40, 0.78, 1); K.poly(g, dl); g.fillStyle = 'rgba(30,34,32,0.3)'; g.fill();
    var dr = sideQuad(R, 'R', R.bx1, W + 40, 0.78, 1); K.poly(g, dr); g.fillStyle = 'rgba(30,34,32,0.3)'; g.fill();
    if (q.model >= 1) {
      for (var fy = 0; fy < 4; fy++) { var yy = lerp(R.by, R.by1, (fy + 1) / 5); seg(g, R.bx, yy, R.bx1, yy, 1.5, lo(0.18)); }
      for (var fx = 0; fx < 8; fx++) { var xx = lerp(R.bx, R.bx1, (fx + 1) / 9); seg(g, xx, R.by, xx, R.by1, 1.2, lo(0.12)); }
      // 墙上的白华与水痕
      for (var ef = 0; ef < M(q, 0, 5, 9); ef++) {
        var ex = R.bx + 60 + rnd() * (R.bx1 - R.bx - 120), ey = R.by + 40 + rnd() * 200, el = 80 + rnd() * 220;
        g.fillStyle = K.lin(g, 0, ey, 0, ey + el, ['rgba(220,220,210,0.16)', 'rgba(220,220,210,0)']); g.fillRect(ex, ey, 6 + rnd() * 18, el);
        g.fillStyle = K.lin(g, 0, ey, 0, ey + el, ['rgba(20,24,22,0.2)', 'rgba(20,24,22,0)']); g.fillRect(ex + 10, ey, 3 + rnd() * 6, el * 1.2);
      }
    }
    // 天花的梁
    if (q.model >= 1) for (var bm = 0; bm < 2; bm++) {
      var X = bm ? 1330 : 590, a0 = R.cp(X - 30, 1), a1 = R.cp(X + 30, 1), a2 = R.cp(X + 30, 4), a3 = R.cp(X - 30, 4);
      fillP(g, [a0[0], a0[1], a1[0], a1[1], a2[0], a2[1], a3[0], a3[1]], '#4a4a4a');
      var b0 = R.cp(X + (X < 960 ? 30 : -30), 1), b1 = R.cp(X + (X < 960 ? 30 : -30), 4);
      fillP(g, [b0[0], b0[1], b1[0], b1[1], b1[0], b1[1] + 30, b0[0], b0[1] + 26], '#3a3a3a');
    }
    // ---- 天花板上的活板（锚点 720-1200, 0-120）：从下面看 ----
    var TP = { X0: 790, X1: 1130, k0: 1.08, k1: 1.6 };
    (function () {
      var outer = ceilQuad(R, TP.X0 - 40, TP.X1 + 40, TP.k0 - 0.03, TP.k1 + 0.1), frame = ceilQuad(R, TP.X0 - 16, TP.X1 + 16, TP.k0 - 0.012, TP.k1 + 0.04), inner = ceilQuad(R, TP.X0, TP.X1, TP.k0, TP.k1);
      fillP(g, outer, '#3a3838');
      fillP(g, frame, '#5a2420'); fillP(g, frame, K.lin(g, 0, frame[1], 0, frame[5], [lo(0.2), warm(0.04)]));
      K.poly(g, inner); texFill(g, q, '#4e5250', TX.steel); fillP(g, inner, lo(0.25));
      // 中缝与加强筋
      var Xm = (TP.X0 + TP.X1) / 2, m0 = R.cp(Xm, TP.k0), m1 = R.cp(Xm, TP.k1 + 0.2); seg(g, m0[0], m0[1], m1[0], m1[1], 3, '#0e0e0e');
      for (var rb = 1; rb < 3; rb++) { var kk = lerp(TP.k0, TP.k1, rb / 3), c0 = R.cp(TP.X0, kk), c1 = R.cp(TP.X1, kk); seg(g, c0[0], c0[1], c1[0], c1[1], 5, '#2e302e'); seg(g, c0[0], c0[1] + 3, c1[0], c1[1] + 3, 1.5, hi(0.1)); }
      // 两侧的铰链
      for (var hk = 0; hk < 2; hk++) for (var sd = 0; sd < 2; sd++) {
        var X2 = sd ? TP.X1 - 6 : TP.X0 + 6, k2 = lerp(TP.k0, TP.k1, 0.25 + hk * 0.5), p = R.cp(X2, k2);
        rect(g, p[0] - 12, p[1] - 6, 24, 12, '#222'); rivet(g, p[0], p[1], 3);
      }
      // 闩（电磁锁的连杆）
      var l0 = R.cp(Xm - 60, TP.k0 + 0.08), l1 = R.cp(Xm + 60, TP.k0 + 0.08); seg(g, l0[0], l0[1], l1[0], l1[1], 8, '#2a2a2a'); seg(g, l0[0], l0[1] - 2, l1[0], l1[1] - 2, 2, hi(0.15));
    })();
    // ---- 后墙：搬出口（锚点 1440-1720, 360-840）与门闩（锚点 1400-1464, 560-600）----
    var DX = 1478, DY = 392, DW = 214, DH = 448;
    (function () {
      // 门框（厚重的钢框嵌在水泥里）
      rect(g, DX - 22, DY - 22, DW + 44, DH + 22, '#2e302e'); bevel(g, DX - 22, DY - 22, DW + 44, DH + 22, 6, 0.1, 0.5);
      g.beginPath(); g.rect(DX, DY, DW, DH); texFill(g, q, '#3e4440', TX.paintD);
      g.save(); g.globalCompositeOperation = 'multiply'; g.beginPath(); g.rect(DX, DY, DW, DH); texFill(g, q, '#806040', TX.rust, 0, 0, 1, 1, 0.45); g.restore();
      g.fillStyle = K.lin(g, DX, 0, DX + DW, 0, [hi(0.08), lo(0.1), lo(0.35)]); g.fillRect(DX, DY, DW, DH);
      bevel(g, DX, DY, DW, DH, 6, 0.1, 0.45);
      // 横筋与铆钉
      for (var b = 0; b < 3; b++) { var by = DY + 40 + b * (DH - 80) / 2; rect(g, DX + 8, by, DW - 16, 14, lo(0.2)); rect(g, DX + 8, by, DW - 16, 2, hi(0.1)); if (q.model >= 1) for (var r = 0; r < 6; r++) rivet(g, DX + 20 + r * (DW - 40) / 5, by + 7, 3); }
      // 铰链（右侧）
      for (var hg = 0; hg < 3; hg++) { g.fillStyle = cylGrad(g, DX + DW + 2, 14, '#3a3e3c'); g.fillRect(DX + DW + 2, DY + 30 + hg * 170, 14, 50); }
      // 锈水从门底流出的痕迹
      if (q.model >= 1) for (var rs = 0; rs < 5; rs++) { var rx = DX + 20 + rnd() * (DW - 40); g.fillStyle = K.lin(g, 0, DY + DH * 0.5, 0, DY + DH, ['rgba(110,60,30,0)', 'rgba(110,60,30,0.35)']); g.fillRect(rx, DY + DH * 0.5, 3 + rnd() * 5, DH * 0.5); }
      // 门下缝透进的一线外光
      rect(g, DX + 6, DY + DH - 4, DW - 12, 4, 'rgba(180,170,150,0.5)');
      // 门闩：墙上的闩座 + 粗铁闩 + 挂锁
      var by2 = 580, bx0 = 1404;
      rect(g, bx0, by2 - 22, 40, 44, '#242624'); bevel(g, bx0, by2 - 22, 40, 44, 4, 0.12, 0.5); rivet(g, bx0 + 10, by2 - 12, 3); rivet(g, bx0 + 10, by2 + 12, 3);
      for (var gd = 0; gd < 2; gd++) { var gx = DX + 18 + gd * 70; rect(g, gx, by2 - 18, 30, 36, '#262826'); rect(g, gx, by2 - 18, 30, 3, hi(0.12)); }
      g.fillStyle = vcylGrad(g, by2 - 10, 20, '#6a6c68'); g.fillRect(bx0 + 6, by2 - 10, DX + 130 - bx0, 20);
      // 把手（朝下）
      g.fillStyle = cylGrad(g, DX + 128, 14, '#6a6c68'); g.fillRect(DX + 128, by2 - 4, 14, 50); circle(g, DX + 135, by2 + 48, 9, '#4a4c48');
      // 锈
      if (q.tex > 0) { g.beginPath(); g.rect(bx0 + 6, by2 - 10, DX + 130 - bx0, 20); texOver(g, q, TX.rust, 'multiply', 0.4); }
    })();
    // ---- 地面：水泥，略往排水沟倾斜，湿 ----
    slabFloor(g, q, R, { far: '#4a4a48', near: '#6e6e6a', t: TX.concF, ta: 0.75 });
    shellAO(g, q, R, 0.5);
    // 水渍（深色的湿斑）
    if (q.model >= 1) for (var wp = 0; wp < M(q, 0, 5, 8); wp++) {
      var kk2 = 1.05 + rnd() * 0.45, X3 = 400 + rnd() * 1100, c = R.fp(X3, kk2);
      ell(g, c[0], c[1], (40 + rnd() * 90) * kk2, (8 + rnd() * 12) * kk2, 'rgba(24,26,26,0.25)');
    }
    // ---- 排水沟（锚点 560-1360, 920-976）----
    (function () {
      var k0 = R.kAtY(926), k1 = R.kAtY(972), ch = floorQuad(R, 640, 1290, k0, k1);
      fillP(g, floorQuad(R, 625, 1305, k0 - 0.015, k1 + 0.02), '#3a3a38');
      fillP(g, ch, '#0c0d0d');
      // 格栅
      var n = M(q, 14, 22, 30);
      for (var i = 0; i <= n; i++) { var X = lerp(646, 1284, i / n), a = R.fp(X, k0 + 0.004), b = R.fp(X, k1 - 0.004); seg(g, a[0], a[1], b[0], b[1], 4, '#3e403e'); seg(g, a[0] - 1, a[1], b[0] - 1, b[1], 1.2, hi(0.18)); }
      var e0 = R.fp(640, k0), e1 = R.fp(1290, k0); seg(g, e0[0], e0[1], e1[0], e1[1], 3, '#4e504c');
      // 沟里的积水反光
      if (q.light >= 1) glowOn(g, function () { var p0 = R.fp(700, (k0 + k1) / 2), p1 = R.fp(1200, (k0 + k1) / 2); seg(g, p0[0], p0[1] + 3, p1[0], p1[1] + 3, 2, 'rgba(160,180,200,0.18)'); });
    })();
    // ---- 往上的水泥楼梯（锚点 1720-1904, 80-880）：沿右墙，往里往上 ----
    (function () {
      var XL = 1600, XR = R.bx1, n = 13, rise = 44, zN = 0.72, dz = 0.016;
      function P(X, h, z) { return R.p(X, R.by1 - h, 1 / z); }
      // 天花上的楼梯口（上面透下执行室的冷光）
      var op = ceilQuad(R, XL - 10, XR, 1.0, 1.16);
      fillP(g, op, '#1a1c1e');
      fillP(g, op, K.lin(g, 0, op[1], 0, op[5], ['rgba(200,214,230,0.35)', 'rgba(200,214,230,0.05)']));
      // 侧面（阶梯形的水泥侧壁，朝左）
      var side = [], i;
      side.push.apply(side, P(XL, 0, zN));
      for (i = 0; i < n; i++) { side.push.apply(side, P(XL, (i + 1) * rise, zN + i * dz)); side.push.apply(side, P(XL, (i + 1) * rise, zN + (i + 1) * dz)); }
      side.push.apply(side, P(XL, 0, zN + n * dz));
      K.poly(g, side); texFill(g, q, '#5a5a58', TX.conc);
      K.poly(g, side); g.fillStyle = K.lin(g, 0, 200, 0, 1000, [lo(0.35), lo(0.15)]); g.fill();
      // 踏面与踢面（从上往下画，近处盖住远处）
      for (i = n - 1; i >= 0; i--) {
        var za = zN + i * dz, zb = za + dz, h0 = i * rise, h1 = (i + 1) * rise;
        var r0 = P(XL, h0, za), r1 = P(XR, h0, za), r2 = P(XR, h1, za), r3 = P(XL, h1, za);
        fillP(g, [r0[0], r0[1], r1[0], r1[1], r2[0], r2[1], r3[0], r3[1]], K.mix('#4a4a48', '#7a7a76', 0.4 + 0.5 * (i / n)));
        var t0 = P(XL, h1, za), t1 = P(XR, h1, za), t2 = P(XR, h1, zb), t3 = P(XL, h1, zb);
        if (h1 < 330) fillP(g, [t0[0], t0[1], t1[0], t1[1], t2[0], t2[1], t3[0], t3[1]], K.mix('#5a5a58', '#9a9a96', 0.3 + 0.6 * (i / n)));
        seg(g, r3[0], r3[1], r2[0], r2[1], 2, hi(0.18));
      }
      // 扶手（钢管，沿左侧）
      var hR = 190, hp = [];
      for (i = 0; i <= n; i += 1) { var p = P(XL + 12, i * rise + hR, zN + i * dz); hp.push(p[0], p[1]); }
      g.save(); g.lineCap = 'round';
      g.beginPath(); g.moveTo(hp[0], hp[1]); for (i = 2; i < hp.length; i += 2) g.lineTo(hp[i], hp[i + 1]); stroke(g, 9, '#2a2c2a');
      g.beginPath(); g.moveTo(hp[0], hp[1] - 2); for (i = 2; i < hp.length; i += 2) g.lineTo(hp[i], hp[i + 1] - 2); stroke(g, 2.5, hi(0.25));
      g.restore();
      for (i = 1; i < n; i += 4) { var a = P(XL + 12, i * rise + hR, zN + i * dz), b = P(XL + 12, (i + 1) * rise, zN + i * dz + dz * 0.5); seg(g, a[0], a[1], b[0], b[1], 5, '#2a2c2a'); }
    })();
    // ---- 白木棺（锚点 80-720, 680-920）：放在两个木架上 ----
    (function () {
      var X0 = 300, X1 = 760, kc = 1.22, z = 1 / kc, dz = 0.035, kF = 1 / (z - dz), kB = 1 / (z + dz);
      function P(X, h, k) { return R.p(X, R.by1 - h, k); }
      var trestH = 84, boxH = 112, top = trestH + boxH;
      if (q.light >= 1) { var c0 = P((X0 + X1) / 2, 0, kc); K.contact(g, c0[0], c0[1], 300, 26, 0.6); }
      // 木架（两个）
      for (var t = 0; t < 2; t++) {
        var Xt = t ? X1 - 70 : X0 + 50;
        for (var lg = 0; lg < 2; lg++) {
          var kl = lg ? kF : kB, a = P(Xt, trestH, kl), b = P(Xt - 14, 0, kl), c = P(Xt + 14, 0, kl);
          K.poly(g, [a[0] - 4, a[1], a[0] + 4, a[1], c[0] + 4, c[1], c[0] - 4, c[1]]); g.fillStyle = lg ? '#5a4632' : '#3a2c1e'; g.fill();
          K.poly(g, [a[0] - 4, a[1], a[0] + 4, a[1], b[0] + 4, b[1], b[0] - 4, b[1]]); g.fill();
        }
        var tb0 = P(Xt - 22, trestH, kB), tb1 = P(Xt + 22, trestH, kF);
        rect(g, Math.min(tb0[0], tb1[0]), tb1[1] - 8, Math.abs(tb1[0] - tb0[0]) + 10, 10, '#4a3826');
      }
      // 棺身：正面（kF）+ 顶面（盖）+ 右端面
      var f0 = P(X0, top, kF), f1 = P(X1, top, kF), f2 = P(X1, trestH, kF), f3 = P(X0, trestH, kF);
      var e0 = P(X1, top, kB), e1 = P(X1, trestH, kB);
      // 右端面（朝向画面中央）
      K.poly(g, [f1[0], f1[1], e0[0], e0[1], e1[0], e1[1], f2[0], f2[1]]); texFill(g, q, '#b8aa8c', TX.hinoki); fillP(g, [f1[0], f1[1], e0[0], e0[1], e1[0], e1[1], f2[0], f2[1]], lo(0.28));
      // 正面
      K.poly(g, [f0[0], f0[1], f1[0], f1[1], f2[0], f2[1], f3[0], f3[1]]); texFill(g, q, '#d0c4a6', TX.hinoki);
      fillP(g, [f0[0], f0[1], f1[0], f1[1], f2[0], f2[1], f3[0], f3[1]], K.lin(g, 0, f0[1], 0, f3[1], [warm(0.06), lo(0.18)]));
      // 盖（略出檐）
      var L0 = P(X0 - 10, top + 14, kF * 1.01), L1 = P(X1 + 10, top + 14, kF * 1.01), L2 = P(X1 + 10, top + 14, kB * 0.99), L3 = P(X0 - 10, top + 14, kB * 0.99);
      var lid = [L0[0], L0[1], L1[0], L1[1], L2[0], L2[1], L3[0], L3[1]];
      K.poly(g, lid); texFill(g, q, '#ddd2b6', TX.hinoki); fillP(g, lid, warm(0.1));
      var M0 = P(X0 - 10, top, kF * 1.01), M1 = P(X1 + 10, top, kF * 1.01);
      K.poly(g, [L0[0], L0[1], L1[0], L1[1], M1[0], M1[1], M0[0], M0[1]]); texFill(g, q, '#c8bc9e', TX.hinoki); fillP(g, [L0[0], L0[1], L1[0], L1[1], M1[0], M1[1], M0[0], M0[1]], lo(0.12));
      seg(g, M0[0], M0[1] + 1, M1[0], M1[1] + 1, 2, lo(0.4));
      // 盖上的小窗（对开的小门，关着）
      var w0 = P(X0 + 60, top + 14, 1 / (z - dz * 0.5)), w1 = P(X0 + 160, top + 14, 1 / (z - dz * 0.5)), w2 = P(X0 + 160, top + 14, 1 / (z + dz * 0.5)), w3 = P(X0 + 60, top + 14, 1 / (z + dz * 0.5));
      fillP(g, [w0[0], w0[1], w1[0], w1[1], w2[0], w2[1], w3[0], w3[1]], 'rgba(150,126,90,0.25)');
      K.poly(g, [w0[0], w0[1], w1[0], w1[1], w2[0], w2[1], w3[0], w3[1]]); stroke(g, 2, 'rgba(90,70,40,0.6)');
      var wm0 = P(X0 + 110, top + 14, 1 / (z - dz * 0.5)), wm1 = P(X0 + 110, top + 14, 1 / (z + dz * 0.5)); seg(g, wm0[0], wm0[1], wm1[0], wm1[1], 1.2, 'rgba(90,70,40,0.5)');
      // 木纹的接缝（正面两条）
      if (q.model >= 1) { var j0 = P(X0, top - 34, kF), j1 = P(X1, top - 34, kF); seg(g, j0[0], j0[1], j1[0], j1[1], 1.2, 'rgba(110,90,60,0.4)'); }
      // 一块叠好的白布放在棺盖上
      var cl0 = P(X1 - 150, top + 16, 1 / (z - dz * 0.6)), cl1 = P(X1 - 60, top + 16, 1 / (z - dz * 0.6)), cl2 = P(X1 - 60, top + 16, 1 / (z + dz * 0.4)), cl3 = P(X1 - 150, top + 16, 1 / (z + dz * 0.4));
      fillP(g, [cl0[0], cl0[1], cl1[0], cl1[1], cl2[0], cl2[1], cl3[0], cl3[1]], '#e8e6e0');
      rect(g, cl0[0], cl0[1], cl1[0] - cl0[0], 6, '#c8c6c0');
    })();
    // ---- 垂下的绳头（锚点 928-992, 80-640）：从活板的缝里垂下来 ----
    (function () {
      var x = 960, y0 = 60, y1 = 628, pts = [];
      for (var i = 0; i <= 30; i++) { var t = i / 30; pts.push(x + Math.sin(t * 2.2) * 6 * t, lerp(y0, y1, t)); }
      rope(g, q, pts, 10);
      // 绳头：缠着麻线，末端散开
      var ex = pts[pts.length - 2], ey = pts[pts.length - 1];
      for (var w2 = 0; w2 < 4; w2++) rect(g, ex - 6, ey - 34 + w2 * 6, 12, 3.5, '#6a5a3a');
      for (var fr = 0; fr < M(q, 4, 7, 10); fr++) { var a = (fr / 9 - 0.5) * 0.9; seg(g, ex, ey, ex + Math.sin(a) * 14, ey + 10 + Math.cos(a) * 6, 1.5, '#9a8a64'); }
    })();
    // ---- 灯：棺上方的铁笼灯泡（吊在天花）----
    var B1 = bareBulb(g, q, 560, 210, { cage: true, top: R.cp(560, 1.15)[1], r: 13 });
    // 搬出口上方的小壁灯（铁笼）
    rect(g, 1572, 318, 26, 18, '#2a2a2a'); seg(g, 1585, 336, 1585, 344, 4, '#2a2a2a');
    var B2 = bareBulb(g, q, 1585, 352, { cage: true, cord: false, r: 10, c1: '#ffe8c0' });
    // ---- 光照 ----
    var op1 = R.cp(1660, 1.08);
    lightMap(g, q, '#363a46', [
      { x: 1585, y: 520, r: 360, ry: 420, c: '#ffe0b8', i: 0.42 },
      { x: 560, y: 360, r: 820, ry: 640, c: '#ffd8a0', i: 0.55, fall: 0.3 },
      { x: 560, y: 760, r: 420, ry: 180, c: '#ffd8a0', i: 0.35 },
      { x: op1[0], y: 260, r: 480, ry: 640, c: '#c8d8ec', i: 0.26 },
      { x: 960, y: 820, r: 700, ry: 260, c: '#a8b4c4', i: 0.15, q: 1 }
    ]);
    bulbGlow(g, q, B1, 300, 0.35, '#ffc070'); bulbGlow(g, q, B2, 160, 0.25, '#ffd8a0');
    if (q.light >= 1) { K.glow(g, op1[0], op1[1] + 10, 200, '#d8e4f4', 0.18); }
    shaft(g, q, [1600, 120, 1740, 120, 1820, 900, 1560, 900], '#d0dcec', 0.03, 0, 120, 0, 900);
    // 湿地面的反光
    floorSheen(g, q, R, 560, 260, '#ffd090', 0.06);
    floorSheen(g, q, R, 1660, 180, '#c8d8ec', 0.05);
    dust(g, q, 4911, 30, 380, 180, 400, 500, '#f0e4d0', 0.25);
    finish(g, q, { vig: 0.62 });
  }
  DM.HDBG.def('gallows_basement', {
    draw: function (g, q) { drawBasement(g, q); },
    lights: [LT(560, 220, 300, '#ffc878', 0.5, 0.06, 'lamp'), LT(1585, 356, 160, '#ffd8a0', 0.4, 0.05, 'lamp'), LT(1660, 120, 220, '#c8d8ec', 0.3, 0, 'glow')],
    key: { x: -0.4, color: '#e8d0b0', amb: '#262a36', rim: 0.45 },
    outdoor: false
  });

  /* ================================================================
   * 教诲堂 chapel —— 宗教教诲用的小礼堂：正面金色的佛龛（佛坛下有几个抽屉）、供花、经卷；
   * 木长椅、一架旧风琴、高窗的光；墙上的「教诲」匾额
   * ================================================================ */
  // 拱形高窗（铁栅、雨痕）
  function archWindow(g, q, x, y, w, h, seed) {
    var rnd = K.rng(seed || 5), ar = w / 2;
    function path(ex) { g.beginPath(); g.moveTo(x - ex, y + h + ex); g.lineTo(x - ex, y + ar); g.arc(x + w / 2, y + ar, ar + ex, PI, TAU); g.lineTo(x + w + ex, y + h + ex); g.closePath(); }
    // 窗套（砖拱）
    path(26); texFill(g, q, '#6a3a2c', TX.brick); path(26); g.fillStyle = lo(0.2); g.fill();
    path(10); g.fillStyle = '#2a2420'; g.fill();
    path(0); g.save(); g.clip();
    g.fillStyle = K.lin(g, x, y, x + w * 0.4, y + h, ['#8e9aa8', '#b8c2cc', '#7e8a98']); g.fillRect(x, y, w, h);
    // 窗外的杉林剪影
    fillP(g, [x, y + h, x, y + h * 0.7, x + w * 0.2, y + h * 0.55, x + w * 0.35, y + h * 0.72, x + w * 0.55, y + h * 0.5, x + w * 0.75, y + h * 0.66, x + w, y + h * 0.58, x + w, y + h], 'rgba(40,52,48,0.55)');
    if (q.model >= 1) for (var i = 0; i < M(q, 0, 14, 26); i++) { var rx = x + rnd() * w, ry = y + rnd() * h, rl = 20 + rnd() * 60; seg(g, rx, ry, rx - 4, ry + rl, 1.2, 'rgba(230,236,244,0.35)'); }
    // 窗棂与铁栅
    rect(g, x + w / 2 - 3, y, 6, h, '#1e1c1a'); for (var r = 1; r < 4; r++) rect(g, x, y + ar + (h - ar) * r / 4 - 3, w, 6, '#1e1c1a');
    for (var b = 1; b < 4; b++) { var bx = x + w * b / 4; g.fillStyle = cylGrad(g, bx - 4, 8, '#2a2a2a'); g.fillRect(bx - 4, y, 8, h); }
    g.restore();
    rect(g, x - 34, y + h + 8, w + 68, 16, '#8a7e6e'); rect(g, x - 34, y + h + 22, w + 68, 5, lo(0.4));
    return { x: x, y: y, w: w, h: h };
  }
  function drawChapel(g, q) {
    setKey(-0.5);
    var R = PR(960, 400, 110, -40, 1810, 700), rnd = K.rng(5001);
    shell(g, q, R, {
      back: { col: '#c0b49e', t: TX.wallC }, side: { col: '#b4a892', t: TX.wallC }, sideL: 0.45, sideR: 0.45
    });
    // 腰板（护墙板）
    var wv = 0.72, wy = lerp(R.by, R.by1, wv);
    g.beginPath(); g.rect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy); texFill(g, q, '#4a3220', TX.panel);
    g.fillStyle = K.lin(g, 0, wy, 0, R.by1, [warm(0.05), lo(0.3)]); g.fillRect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy);
    rect(g, R.bx, wy - 10, R.bx1 - R.bx, 14, '#2e1e10'); rect(g, R.bx, wy - 10, R.bx1 - R.bx, 2, warm(0.25));
    sideBand(g, q, R, 'L', wv, 1, '#4a3220', TX.panel, lo(0.35)); sideBand(g, q, R, 'R', wv, 1, '#4a3220', TX.panel, lo(0.35));
    // 顶部的木梁（檐板）
    g.beginPath(); g.rect(0, 0, W, 34); texFill(g, q, '#3a2414', TX.teakH); rect(g, 0, 30, W, 4, lo(0.4)); rect(g, 0, 32, W, 2, warm(0.15));
    // ---- 高窗（锚点 80-560, 120-440）：两扇拱窗 ----
    var W1 = archWindow(g, q, 150, 142, 150, 284, 5002), W2 = archWindow(g, q, 400, 142, 150, 284, 5003);
    // ---- 匾额（锚点 760-1160, 40-120）----
    (function () {
      var x = 790, y = 46, w = 340, h = 70;
      if (q.light >= 1) softRect(g, x + 6, y + 8, w, h, 10, 0.35);
      g.beginPath(); g.rect(x - 10, y - 10, w + 20, h + 20); texFill(g, q, '#2a180c', TX.teakH); bevel(g, x - 10, y - 10, w + 20, h + 20, 5, 0.2, 0.5);
      rect(g, x, y, w, h, '#16100a'); rect(g, x + 4, y + 4, w - 8, h - 8, '#1e140c');
      txt(g, '教　誨', x + w / 2, y + h / 2 + 2, 46, '#f0d488', { weight: 'bold', shadow: 'rgba(0,0,0,0.6)' });
      for (var c = 0; c < 2; c++) circle(g, x + 16 + c * (w - 32), y + h / 2, 4, '#b8903e');
    })();
    // ---- 壇（低台）----
    var D = { X0: 560, X1: 1360, k0: 1.0, k1: 1.16, h: 42 };
    function P(X, h, k) { return R.p(X, R.by1 - h, k); }
    (function () {
      var t0 = P(D.X0, D.h, D.k1), t1 = P(D.X1, D.h, D.k1), t2 = P(D.X1, D.h, D.k0), t3 = P(D.X0, D.h, D.k0);
      K.poly(g, [t0[0], t0[1], t1[0], t1[1], t2[0], t2[1], t3[0], t3[1]]); texFill(g, q, '#3a2616', TX.teakH); fillP(g, [t0[0], t0[1], t1[0], t1[1], t2[0], t2[1], t3[0], t3[1]], warm(0.06));
      var f0 = P(D.X0, 0, D.k1), f1 = P(D.X1, 0, D.k1);
      g.beginPath(); g.rect(t0[0], t0[1], t1[0] - t0[0], f0[1] - t0[1]); texFill(g, q, '#2a180c', TX.teakH);
      rect(g, t0[0], t0[1], t1[0] - t0[0], 2, warm(0.3)); rect(g, t0[0], t0[1], t1[0] - t0[0], f0[1] - t0[1], lo(0.25));
      void f1;
    })();
    // ---- 佛坛（锚点 640-1280, 160-600）与抽屉（锚点 800-1120, 560-640）----
    var CDL = [];
    (function () {
      var kB = 1.1, X0 = 740, X1 = 1180, hTop = 210;
      var a = P(X0, hTop, kB), b = P(X1, 0 + D.h, kB);
      // 须弥坛（底座）
      if (q.light >= 1) softRect(g, a[0] + 6, a[1] + 8, b[0] - a[0], b[1] - a[1], 10, 0.4);
      g.beginPath(); g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); texFill(g, q, '#1a100a', TX.teakH);
      g.fillStyle = K.lin(g, 0, a[1], 0, b[1], [warm(0.06), lo(0.35)]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      // 金色的框线
      rect(g, a[0], a[1], b[0] - a[0], 6, '#b8903e'); rect(g, a[0], a[1] + 1, b[0] - a[0], 1.5, warm(0.5));
      rect(g, a[0] + 8, b[1] - 14, b[0] - a[0] - 16, 4, '#8a6a2a');
      // 抽屉一排（四个）：y 约 566-634
      var dTop = P(X0, 152, kB)[1], dBot = P(X0, 86, kB)[1], n = 4, dw = (b[0] - a[0] - 40) / n;
      for (var i = 0; i < n; i++) {
        var dx = a[0] + 20 + i * dw;
        groove(g, dx + 4, dTop, dw - 8, dBot - dTop, 3, 0.45);
        g.beginPath(); g.rect(dx + 7, dTop + 3, dw - 14, dBot - dTop - 6); texFill(g, q, '#24160c', TX.teakH);
        rect(g, dx + 7, dTop + 3, dw - 14, 2, warm(0.18));
        // 金色的环形拉手
        var hx = dx + dw / 2, hy = (dTop + dBot) / 2;
        circle(g, hx, hy - 6, 7, '#8a6a2a'); g.beginPath(); g.arc(hx, hy + 2, 10, 0, PI); stroke(g, 3, '#c8a050');
      }
      // 上沿（莲瓣纹）
      if (q.model >= 1) for (var lp = 0; lp < 14; lp++) { var lx = a[0] + 14 + lp * (b[0] - a[0] - 28) / 13; g.beginPath(); g.moveTo(lx - 12, a[1] + 28); g.quadraticCurveTo(lx, a[1] + 8, lx + 12, a[1] + 28); stroke(g, 2, 'rgba(184,144,62,0.6)'); }
      // 宫殿形的佛龛（厨子）
      var sx0 = 770, sx1 = 1150, sTop = 176, sBot = a[1];
      if (q.light >= 1) softRect(g, sx0 + 8, sTop + 10, sx1 - sx0, sBot - sTop, 14, 0.45);
      // 屋顶
      fillP(g, [sx0 - 60, sTop + 40, sx1 + 60, sTop + 40, sx1 + 20, sTop, sx0 - 20, sTop], '#1a120a');
      g.beginPath(); g.moveTo(sx0 - 70, sTop + 44); g.quadraticCurveTo(sx0 - 40, sTop + 30, sx0 - 20, sTop + 2); g.lineTo(sx1 + 20, sTop + 2); g.quadraticCurveTo(sx1 + 40, sTop + 30, sx1 + 70, sTop + 44); stroke(g, 5, '#c8a050');
      rect(g, sx0 - 50, sTop + 40, sx1 - sx0 + 100, 10, '#8a6a2a');
      // 柱与内部
      rect(g, sx0, sTop + 50, sx1 - sx0, sBot - sTop - 50, '#120c08');
      var ix = sx0 + 34, iw = sx1 - sx0 - 68, iy = sTop + 60, ih = sBot - iy - 4;
      g.fillStyle = K.rad(g, 960, iy + ih * 0.4, 20, ih, ['#9a7430', '#5a3e12', '#22160a']); g.fillRect(ix, iy, iw, ih);
      for (var pl = 0; pl < 2; pl++) { var px = pl ? sx1 - 30 : sx0 + 4; g.fillStyle = K.lin(g, px, 0, px + 26, 0, ['#5a3a10', '#e0c070', '#8a6424']); g.fillRect(px, sTop + 50, 26, sBot - sTop - 54); }
      // 垂饰（瓔珞）
      if (q.model >= 1) for (var yr = 0; yr < 9; yr++) { var yx = ix + 12 + yr * (iw - 24) / 8; seg(g, yx, iy, yx, iy + 30 + (yr % 2) * 12, 1.5, '#d8b860'); circle(g, yx, iy + 32 + (yr % 2) * 12, 3, '#f0d080'); }
      fillP(g, [ix, iy, ix + iw, iy, ix + iw - 20, iy + 14, ix + 20, iy + 14], '#b8903e');
      // 莲台（把佛像抬高，免得被香炉挡住）
      for (var lt = 0; lt < 3; lt++) ell(g, 960, sBot - 14 - lt * 14, 70 - lt * 10, 12, lt % 2 ? '#8a6424' : '#c8a050');
      buddha(g, q, 960, sBot - 52, 0.95);
      if (q.light >= 1) K.ao(g, ix, iy, iw, ih, 40, 0.5);
      // 底座上的供具：蜡烛、香炉、金莲花、经卷
      var by = a[1] + 2;
      CDL.push(candle(g, q, 800, by, 52, true), candle(g, q, 1120, by, 52, true));
      for (var vs = -1; vs <= 1; vs += 2) {
        var vx = 960 + vs * 118;
        // 金莲（常花）
        for (var lf = 0; lf < 3; lf++) { var lxx = vx + (lf - 1) * 16, ly = by - 70 - (lf === 1 ? 26 : 0); seg(g, vx, by - 34, lxx, ly, 2, '#a8843a'); g.beginPath(); g.moveTo(lxx - 9, ly); g.quadraticCurveTo(lxx, ly - 22, lxx + 9, ly); g.closePath(); g.fillStyle = brassGrad(g, lxx - 9, 0, lxx + 9, 0); g.fill(); }
        fillP(g, [vx - 12, by - 36, vx + 12, by - 36, vx + 16, by, vx - 16, by], K.lin(g, vx - 16, 0, vx + 16, 0, ['#4a3410', '#d8b868', '#6a4a18']));
      }
      var CN = censer(g, q, 960, by + 10, 0.78, 3); CDL.push({ tips: CN.tips });
      scroll(g, q, 868, by - 7, 44, 6, '#d8ccb0'); scroll(g, q, 1010, by - 7, 44, 6, '#c8b890');
    })();
    // ---- 地面：木地板 + 中央通道的地毯 ----
    plankFloor(g, q, R, { pw: 84, seed: 5021, far: '#3a2818', near: '#6a4e34', t: TX.floorW, ta: 0.8 });
    shellAO(g, q, R, 0.42);
    // 壇的前面（地板盖住之后再画一遍台阶前缘）
    (function () {
      var t0 = P(D.X0, D.h, D.k1), t1 = P(D.X1, D.h, D.k1), f0 = P(D.X0, 0, D.k1);
      g.beginPath(); g.rect(t0[0], t0[1], t1[0] - t0[0], f0[1] - t0[1]); texFill(g, q, '#2a180c', TX.teakH);
      rect(g, t0[0], t0[1], t1[0] - t0[0], 2, warm(0.3)); rect(g, t0[0], t0[1] + 4, t1[0] - t0[0], f0[1] - t0[1] - 4, lo(0.25));
      if (q.light >= 1) K.ao(g, t0[0], f0[1], t1[0] - t0[0], 16, 14, 0.5, 't');
      // 地毯
      var cp = floorQuad(R, 880, 1040, D.k1, 3);
      K.poly(g, cp); texFill(g, q, '#4a1c1e', TX.wine); fillP(g, cp, lo(0.1));
      var e0 = R.fp(880, D.k1), e1 = R.fp(880, 3), e2 = R.fp(1040, D.k1), e3 = R.fp(1040, 3);
      seg(g, e0[0], e0[1], e1[0], e1[1], 3, 'rgba(184,144,62,0.4)'); seg(g, e2[0], e2[1], e3[0], e3[1], 3, 'rgba(184,144,62,0.4)');
    })();
    // 壇下：木鱼与钵（坐垫上）
    (function () {
      var c = R.fp(700, 1.24);
      if (q.light >= 1) K.contact(g, c[0], c[1], 60, 10, 0.5);
      ell(g, c[0], c[1] - 8, 54, 14, '#5a1e20'); ell(g, c[0], c[1] - 14, 48, 11, '#7a2a2a');
      ell(g, c[0], c[1] - 44, 40, 32, K.lin(g, c[0] - 40, 0, c[0] + 40, 0, ['#3a1e0a', '#9a5a22', '#5a3010']));
      seg(g, c[0] - 30, c[1] - 44, c[0] + 30, c[1] - 44, 3, '#1e0e04');
      var d = R.fp(1220, 1.24);
      if (q.light >= 1) K.contact(g, d[0], d[1], 60, 10, 0.5);
      ell(g, d[0], d[1] - 8, 54, 14, '#5a1e20'); ell(g, d[0], d[1] - 14, 48, 11, '#7a2a2a');
      g.beginPath(); g.moveTo(d[0] - 44, d[1] - 20); g.quadraticCurveTo(d[0] - 44, d[1] - 64, d[0], d[1] - 66); g.quadraticCurveTo(d[0] + 44, d[1] - 64, d[0] + 44, d[1] - 20); g.closePath();
      g.fillStyle = brassGrad(g, d[0] - 44, 0, d[0] + 44, 0); g.fill(); ell(g, d[0], d[1] - 64, 40, 7, '#3a2a10');
    })();
    // ---- 风琴（锚点 1520-1880, 440-800）：靠墙立着的脚踏风琴 ----
    (function () {
      var k = 1.3, X0 = 1430, X1 = 1680, kb = 1.18;
      var fl = P(X0, 0, k)[1];
      var x0 = P(X0, 0, k)[0], x1 = P(X1, 0, k)[0];
      if (q.light >= 1) K.contact(g, (x0 + x1) / 2, fl, (x1 - x0) * 0.6, 14, 0.6);
      var topY = P(X0, 330, k)[1], kbY = P(X0, 170, k)[1], baseY = P(X0, 150, k)[1];
      // 左侧面（朝画面中央，可见）
      var s0 = P(X0, 330, k), s1 = P(X0, 330, kb), s2 = P(X0, 0, kb), s3 = P(X0, 0, k);
      K.poly(g, [s0[0], s0[1], s1[0], s1[1], s2[0], s2[1], s3[0], s3[1]]); texFill(g, q, '#3a2414', TX.teak); fillP(g, [s0[0], s0[1], s1[0], s1[1], s2[0], s2[1], s3[0], s3[1]], lo(0.35));
      // 正面上部（谱架与雕饰）
      g.beginPath(); g.rect(x0, topY, x1 - x0, kbY - topY); texFill(g, q, '#4a2c16', TX.teak);
      g.fillStyle = K.lin(g, 0, topY, 0, kbY, [warm(0.08), lo(0.2)]); g.fillRect(x0, topY, x1 - x0, kbY - topY);
      // 顶冠
      fillP(g, [x0 - 10, topY, x1 + 10, topY, x1 - 10, topY - 22, (x0 + x1) / 2 + 30, topY - 40, (x0 + x1) / 2 - 30, topY - 40, x0 + 10, topY - 22], '#3a2212');
      // 镂空板（布衬）
      rect(g, x0 + 30, topY + 20, x1 - x0 - 60, 70, '#5a2020');
      if (q.model >= 1) for (var fr = 0; fr < 6; fr++) { var fx = x0 + 44 + fr * (x1 - x0 - 88) / 5; g.beginPath(); g.arc(fx, topY + 55, 14, 0, TAU); stroke(g, 4, '#3a2212'); }
      // 谱架与一本摊开的经本
      rect(g, x0 + 40, kbY - 56, x1 - x0 - 80, 8, '#2a180c');
      fillP(g, [(x0 + x1) / 2 - 70, kbY - 52, (x0 + x1) / 2 + 70, kbY - 52, (x0 + x1) / 2 + 62, kbY - 100, (x0 + x1) / 2 - 62, kbY - 100], '#e4dcc8');
      seg(g, (x0 + x1) / 2, kbY - 52, (x0 + x1) / 2, kbY - 100, 1.5, 'rgba(90,70,50,0.6)');
      if (q.model >= 1) for (var tl = 0; tl < 6; tl++) { var tx = (x0 + x1) / 2 - 54 + tl * 9; seg(g, tx, kbY - 94, tx, kbY - 60, 1, 'rgba(40,30,20,0.5)'); seg(g, tx + 62, kbY - 94, tx + 62, kbY - 60, 1, 'rgba(40,30,20,0.5)'); }
      // 键盘（前伸的键床）
      var kf = k * 1.07, k0 = P(X0 + 10, 170, kf), k1 = P(X1 - 10, 170, kf);
      fillP(g, [x0 + 10, kbY, x1 - 10, kbY, k1[0], k1[1], k0[0], k0[1]], '#efe8d8');
      var nk = M(q, 0, 24, 36);
      for (var kk = 1; kk < nk; kk++) { var t = kk / nk, ax = lerp(x0 + 10, x1 - 10, t), bx = lerp(k0[0], k1[0], t); seg(g, ax, kbY, bx, k0[1], 1, 'rgba(60,50,40,0.5)'); if (kk % 7 !== 0 && kk % 7 !== 3) { var cx2 = lerp(ax, bx, 0.45); seg(g, ax + 3, kbY, cx2 + 3, lerp(kbY, k0[1], 0.55), 3, '#1a1410'); } }
      fillP(g, [k0[0] - 6, k0[1], k1[0] + 6, k1[1], k1[0] + 6, k1[1] + 14, k0[0] - 6, k0[1] + 14], '#2a180c');
      // 下柜
      var lowTop = k0[1] + 14;
      g.beginPath(); g.rect(x0, lowTop, x1 - x0, fl - lowTop); texFill(g, q, '#3e2412', TX.teak);
      g.fillStyle = K.lin(g, 0, lowTop, 0, fl, [lo(0.15), lo(0.4)]); g.fillRect(x0, lowTop, x1 - x0, fl - lowTop);
      groove(g, x0 + 20, lowTop + 16, x1 - x0 - 40, (fl - lowTop) * 0.45, 4, 0.4);
      // 两块踏板（铺着磨旧的地毯）
      for (var pd = 0; pd < 2; pd++) { var pxx = x0 + 50 + pd * (x1 - x0 - 150) / 1, pw = 50; fillP(g, [pxx, fl - 46, pxx + pw, fl - 46, pxx + pw + 6, fl - 10, pxx - 6, fl - 10], '#5a2a24'); rect(g, pxx - 6, fl - 12, pw + 12, 5, '#2a1a10'); }
      // 拉杆（音栓）
      if (q.model >= 1) for (var sp = 0; sp < 8; sp++) { var sx = x0 + 34 + sp * (x1 - x0 - 68) / 7; circle(g, sx, kbY - 20, 6, '#e8e0c8'); circle(g, sx, kbY - 20, 3, '#5a3a1a'); }
      void baseY;
    })();
    // ---- 长椅（锚点 120-1800, 680-960）：从后面看的两排 ----
    function pew(X0, X1, k) {
      var col = '#644630', h0 = 0, ht = 156, hs = 90;
      if (q.light >= 1) { var c0 = P((X0 + X1) / 2, 0, k * 0.95); K.contact(g, c0[0], c0[1], (c0[0] - P(X0, 0, k)[0]) * 1.1, 18 * k, 0.55); }
      var kS = k * 0.9;
      var legs = [X0 + 26, X1 - 26];
      for (var i = 0; i < legs.length; i++) { var a = P(legs[i], hs, kS), b = P(legs[i], 0, kS), lw = 12 * kS; rect(g, a[0] - lw / 2, a[1], lw, b[1] - a[1], K.shade(col, -0.5)); }
      var s0 = P(X0, hs, k), s1 = P(X1, hs, k), s2 = P(X1, hs, kS * 0.96), s3 = P(X0, hs, kS * 0.96);
      K.poly(g, [s0[0], s0[1], s1[0], s1[1], s2[0], s2[1], s3[0], s3[1]]); texFill(g, q, col, TX.oakH); fillP(g, [s0[0], s0[1], s1[0], s1[1], s2[0], s2[1], s3[0], s3[1]], warm(0.08));
      // 端板（侧板，木雕弧线）
      for (var e = 0; e < 2; e++) {
        var X = e ? X1 : X0, a2 = P(X, ht + 10, k), b2 = P(X, 0, k), c2 = P(X, 0, kS), d2 = P(X, hs + 20, kS);
        K.poly(g, [a2[0], a2[1], b2[0], b2[1], c2[0], c2[1], d2[0], d2[1]]); texFill(g, q, col, TX.teak);
        fillP(g, [a2[0], a2[1], b2[0], b2[1], c2[0], c2[1], d2[0], d2[1]], (X < R.vx) === (e === 1) ? warm(0.05) : lo(0.35));
      }
      // 靠背（背面，一整块板）
      var t = P(X0, ht, k), u = P(X1, hs + 10, k);
      g.beginPath(); g.rect(t[0], t[1], u[0] - t[0], u[1] - t[1]); texFill(g, q, col, TX.teakH);
      g.fillStyle = K.lin(g, 0, t[1], 0, u[1], [warm(0.1), lo(0.3)]); g.fillRect(t[0], t[1], u[0] - t[0], u[1] - t[1]);
      rect(g, t[0] - 4, t[1] - 4, u[0] - t[0] + 8, 9 * k / 1.5, '#3a2414'); rect(g, t[0] - 4, t[1] - 4, u[0] - t[0] + 8, 2, warm(0.3));
      // 背后的经本架
      var bk = P(X0 + 20, ht - 40, k), bk1 = P(X1 - 20, ht - 40, k);
      rect(g, bk[0], bk[1], bk1[0] - bk[0], 8 * k / 1.5, '#2a180c');
      if (q.model >= 1) for (var bb = 0; bb < 6; bb++) { var bx = lerp(bk[0] + 20, bk1[0] - 40, bb / 5); rect(g, bx, bk[1] - 30 * k / 1.5, 24 * k / 1.5, 30 * k / 1.5, bb % 2 ? '#3a2a4a' : '#5a2a22'); }
      var h0p = P(X0, 30, k), h1p = P(X1, 30, k); rect(g, h0p[0], h0p[1], h1p[0] - h0p[0], 7 * k / 1.5, K.shade(col, -0.4));
      void h0;
    }
    pew(240, 860, 1.88); pew(1060, 1680, 1.88);
    pew(200, 850, 2.4); pew(1070, 1720, 2.4);
    // 两盏吊灯（乳白碗形）
    var L1 = bowlLamp(g, q, 620, 250, 50, { cord: true, top: 0 }), L2 = bowlLamp(g, q, 1300, 250, 50, { cord: true, top: 0 });
    // ---- 光照 ----
    lightMap(g, q, '#363440', [
      { x: 350, y: 300, r: 620, ry: 520, c: '#b8c4d4', i: 0.42 },
      { pts: [150, 440, 560, 440, 1100, 1080, 300, 1080], c: '#b8c8dc', i: 0.25, fx0: 0, fy0: 440, fx1: 0, fy1: 1080, q: 1 },
      { x: 960, y: 380, r: 520, ry: 380, c: '#ffcc88', i: 0.5 },
      { x: 620, y: 420, r: 560, ry: 420, c: '#ffe2b4', i: 0.32 },
      { x: 1300, y: 420, r: 560, ry: 420, c: '#ffe2b4', i: 0.32 },
      { x: 960, y: 880, r: 900, ry: 260, c: '#e8d4b8', i: 0.22, q: 1 },
      { x: 960, y: 760, r: 1100, ry: 340, c: '#d8c8b0', i: 0.26 },
      { x: 960, y: 80, r: 260, ry: 90, c: '#ffe0a8', i: 0.3 }
    ]);
    windowGlow(g, q, W1, 0.12, '#c8d4e2'); windowGlow(g, q, W2, 0.12, '#c8d4e2');
    shaft(g, q, [150, 300, 300, 300, 760, 1000, 420, 1000], '#cfdcec', 0.05, 0, 300, 0, 1000);
    shaft(g, q, [400, 300, 550, 300, 1040, 1000, 700, 1000], '#cfdcec', 0.045, 0, 300, 0, 1000);
    for (var c = 0; c < CDL.length; c++) { if (CDL[c].tips) { emberGlow(g, q, CDL[c].tips); smoke(g, q, CDL[c].tips[1][0], CDL[c].tips[1][1], 140, 0.2, 5031); } else if (q.light >= 1) K.glow(g, CDL[c].x, CDL[c].y + 6, 130, '#ffb060', 0.26); }
    if (q.light >= 1) { K.glow(g, 960, 360, 260, '#ffc860', 0.12); K.glow(g, L1.x, L1.y + 6, 220, '#ffe0b0', 0.22); K.glow(g, L2.x, L2.y + 6, 220, '#ffe0b0', 0.22); }
    floorSheen(g, q, R, 960, 200, '#ffd8a0', 0.06);
    dust(g, q, 5041, 40, 200, 300, 700, 600, '#e8eef8', 0.25);
    void rnd;
    finish(g, q, { vig: 0.55 });
  }
  DM.HDBG.def('chapel', {
    draw: function (g, q) { drawChapel(g, q); },
    lights: [LT(225, 284, 220, '#c0ccdc', 0.35, 0, 'window'), LT(475, 284, 220, '#c0ccdc', 0.35, 0, 'window'),
      LT(800, 430, 70, '#ffb060', 0.5, 0.35, 'candle'), LT(1120, 430, 70, '#ffb060', 0.5, 0.35, 'candle'),
      LT(620, 262, 220, '#ffe0b0', 0.4, 0.03, 'lamp'), LT(1300, 262, 220, '#ffe0b0', 0.4, 0.03, 'lamp')],
    key: { x: -0.4, color: '#e8dcc8', amb: '#32303c', rim: 0.4 },
    outdoor: false
  });

  /* ================================================================
   * 惩罚房走廊 punish_corridor —— 半地下的低矮水泥走廊。正面一排四扇厚铁门（走廊一侧插铁闩），
   * 墙脚的排水沟，右端尽头的书库门，左边上楼的水泥台阶，一盏裸灯泡
   * variant flood：地上积水，第二扇门的送饭口往外喷水
   * ================================================================ */
  // 地面积水：半透明的暗水面 + 倒影 + 波纹
  function waterSheet(g, q, R, k0, seed, refl) {
    var y0 = R.fy(k0), rnd = K.rng(seed || 9);
    g.save(); g.beginPath(); g.rect(0, y0, W, H - y0); g.clip();
    g.fillStyle = K.lin(g, 0, y0, 0, H, [K.rgba('#1a2a30', 0.62), K.rgba('#22343a', 0.48), K.rgba('#2a3c40', 0.38)]); g.fillRect(0, y0, W, H - y0);
    // 倒影（竖向拉长的光条）
    if (refl) for (var i = 0; i < refl.length; i++) {
      var r = refl[i];
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = K.lin(g, 0, y0, 0, y0 + r.l, [[0, K.rgba(r.c, r.a)], [1, K.rgba(r.c, 0)]]);
      g.beginPath(); g.moveTo(r.x - r.w * 0.5, y0); g.lineTo(r.x + r.w * 0.5, y0); g.lineTo(r.x + r.w * 1.4, y0 + r.l); g.lineTo(r.x - r.w * 1.4, y0 + r.l); g.closePath(); g.fill();
      g.restore();
    }
    // 波纹：横向的细亮线，越近越宽
    if (q.model >= 1) for (var j = 0; j < M(q, 0, 40, 80); j++) {
      var t = rnd(), y = y0 + Math.pow(t, 1.4) * (H - y0), kk = R.kAtY(y), wl = (20 + rnd() * 80) * kk, x = rnd() * W;
      seg(g, x, y, x + wl, y, 0.8 + kk * 0.6, K.rgba('#c8dce4', 0.05 + rnd() * 0.08));
      seg(g, x + 4, y + 1.6 * kk, x + wl - 6, y + 1.6 * kk, 0.8, lo(0.12));
    }
    g.restore();
    // 水线
    seg(g, 0, y0, W, y0, 1.5, 'rgba(190,210,220,0.18)');
  }
  // 喷水：从 (x,y) 往镜头方向喷出、落到地面 (fx,fy)
  function waterJet(g, q, x, y, w, fx, fy, seed) {
    var rnd = K.rng(seed || 11), n = M(q, 5, 9, 14);
    g.save(); g.lineCap = 'round';
    // 水柱主体：往前冲出后下坠，越往下越散
    g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x - w * 0.6, y + 90, fx - w * 0.7, fy - 6);
    g.lineTo(fx + w * 0.7, fy - 6); g.quadraticCurveTo(x + w * 0.6, y + 90, x + w / 2, y); g.closePath();
    g.fillStyle = K.lin(g, 0, y, 0, fy, [K.rgba('#d4e4ec', 0.42), K.rgba('#a8c0cc', 0.14), K.rgba('#c8dce4', 0.05)]); g.fill();
    for (var i = 0; i < n; i++) {
      var t = (i / (n - 1) - 0.5) * (0.7 + rnd() * 0.5), sx = x + t * w * 0.9, ex = fx + t * w * 2.0 + (rnd() - 0.5) * 40, ey = fy + (rnd() - 0.5) * 16;
      var cx = sx + t * w * (0.3 + rnd() * 0.8), cy = y + 20 + rnd() * 50;
      g.beginPath(); g.moveTo(sx, y); g.quadraticCurveTo(cx, cy, ex, ey);
      g.lineWidth = 2 + rnd() * 7; g.strokeStyle = K.rgba('#b8d0dc', 0.08 + rnd() * 0.16); g.stroke();
      g.lineWidth = 1 + rnd(); g.strokeStyle = K.rgba('#eef6fa', 0.12 + rnd() * 0.3); g.stroke();
    }
    // 出口处的水舌
    fillP(g, [x - w / 2, y, x + w / 2, y, x + w / 2 + 10, y + 26, x - w / 2 - 10, y + 26], 'rgba(200,220,230,0.35)');
    // 飞沫
    if (q.model >= 1) for (var d = 0; d < M(q, 0, 50, 110); d++) {
      var tt = rnd(), px = lerp(x, fx, tt) + (rnd() - 0.5) * (w + tt * w * 3), py = lerp(y, fy, tt * tt) + (rnd() - 0.5) * 40;
      circle(g, px, py, 0.8 + rnd() * 2.2, K.rgba('#e4f0f6', 0.2 + rnd() * 0.4));
    }
    // 落水处的水花
    for (var s = 0; s < 3; s++) { g.beginPath(); K.ellipse(g, fx, fy + 4, 60 + s * 50, 10 + s * 7); stroke(g, 2, K.rgba('#d8e8ee', 0.22 - s * 0.06)); }
    ell(g, fx, fy, 70, 14, 'rgba(220,236,242,0.25)');
    g.restore();
  }
  function drawCorridor(g, q, flood) {
    setKey(-0.3);
    var R = PR(1100, 520, -200, 150, 1760, 870), rnd = K.rng(6001);
    shell(g, q, R, {
      back: { col: '#8a8a84', t: TX.wallD, over: TX.stain, overA: 0.18 },
      right: { col: '#7a7a74', t: TX.wallD }, ceil: { col: '#5a5a58', t: TX.concD }, sideR: 0.5
    });
    // 墙裙（深灰绿油漆）
    var wv = 0.5, wy = lerp(R.by, R.by1, wv);
    g.beginPath(); g.rect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy); texFill(g, q, '#4a5650', TX.wallG);
    g.fillStyle = K.lin(g, 0, wy, 0, R.by1, [lo(0.2), lo(0.42)]); g.fillRect(R.bx, wy, R.bx1 - R.bx, R.by1 - wy);
    rect(g, R.bx, wy - 3, R.bx1 - R.bx, 4, '#2e3632');
    sideBand(g, q, R, 'R', wv, 1, '#4a5650', TX.wallG, lo(0.45));
    // 潮气的水痕（从墙脚往上）
    if (q.model >= 1) for (var s = 0; s < M(q, 0, 14, 24); s++) {
      var sx = rnd() * 1760, sh = 60 + rnd() * 200;
      g.fillStyle = K.lin(g, 0, R.by1 - sh, 0, R.by1, [K.rgba('#2a2c26', 0), K.rgba('#2a2c26', 0.3)]); g.fillRect(sx, R.by1 - sh, 30 + rnd() * 120, sh);
    }
    // 天花上的管道（沿走廊）
    (function () {
      var pipes = [[1.08, 14, '#5a5e5c'], [1.22, 22, '#4a4e4c'], [1.32, 10, '#3e2a1e']];
      for (var i = 0; i < pipes.length; i++) {
        var k = pipes[i][0], y = R.cp(0, k)[1] + pipes[i][1] * k * 0.6, d = pipes[i][1] * k;
        g.fillStyle = vcylGrad(g, y, d, pipes[i][2]); g.fillRect(0, y, R.cp(1760, k)[0], d);
        if (q.light >= 1) softRect(g, 0, y + d, R.cp(1760, k)[0], 10 * k, 6, 0.3);
        for (var c = 0; c < 6; c++) { var cx = 160 + c * 300 + i * 70; rect(g, cx, y - 4, 10 * k, d + 8, '#2a2c2a'); }
      }
      rect(g, 0, R.by - 6, R.bx1, 6, lo(0.3));
    })();
    // ---- 四扇铁门（锚点 doors 560-1760；第二扇 920-1160）----
    var DOORS = [620, 920, 1220, 1520], NUMS = ['一', '二', '三', '四'], DR = [];
    for (var d = 0; d < 4; d++) {
      var dx = DOORS[d];
      if (q.light >= 1) softRect(g, dx - 10, 262, 280, 610, 18, 0.35);
      DR.push(ironDoor(g, q, dx, 270, 240, 600, {
        col: d === 3 ? '#3e4a46' : '#46524c', fw: 14, num: NUMS[d], seed: 6010 + d, peepY: 0.16,
        slot: { y: 560, w: 96, h: 48 }, bolt: { y: 500, x: dx + 34, l: 170, open: false }
      }));
      // 门上方的小名牌框（空）
      rect(g, dx + 70, 226, 100, 22, '#2a2e2c'); rect(g, dx + 74, 230, 92, 14, '#c8c4b4');
      if (flood && q.model >= 1) {
        // 门缝渗出的水痕
        g.fillStyle = K.lin(g, 0, 840, 0, 870, ['rgba(170,200,210,0)', 'rgba(170,200,210,0.35)']); g.fillRect(dx + 6, 846, 228, 24);
      }
    }
    // 门与门之间的编号与告示
    rect(g, 1180, 360, 22, 6, lo(0.3));
    // ---- 书库门（右端尽头，锚点 1760-1904）----
    sideDoor(g, q, R, 'R', 1772, 1900, 0.13, { col: '#4a3624', frame: '#2a2018', glass: true, glassCol: 'rgba(60,66,70,0.9)', gap: '#060606' });
    (function () { var f = sideMap(R, 'R', 1772, 1900, 0.13, 1); mapRect(g, f, 0.26, 0.22, 0.74, 0.3, '#d8d0bc'); var c = f(0.5, 0.26); txt(g, '書庫', c[0], c[1] + 1, 15, '#2a2018', { weight: 'bold' }); })();
    // ---- 地面 + 排水沟（锚点 drain 560-1760 × 880-936）----
    slabFloor(g, q, R, { far: '#3e3e3c', near: '#62625e', t: TX.concF, ta: 0.8, joints: 220 });
    shellAO(g, q, R, 0.45);
    (function () {
      var gq = floorQuad(R, 560, 1760, 1.03, 1.15);
      // 从侧面看到的沟壁 + 沟底
      fillP(g, gq, '#141614');
      var a = R.fp(560, 1.03), b = R.fp(1760, 1.03), c = R.fp(1760, 1.15), e = R.fp(560, 1.15);
      fillP(g, [a[0], a[1], b[0], b[1], b[0], b[1] + 18, a[0], a[1] + 18], '#3a3c3a');
      fillP(g, [a[0], a[1] + 18, b[0], b[1] + 18, c[0], c[1] - 2, e[0], e[1] - 2], flood ? '#2a3a40' : '#1c201e');
      seg(g, e[0], e[1], c[0], c[1], 3, '#8a8a86'); seg(g, e[0], e[1] + 2, c[0], c[1] + 2, 2, lo(0.4));
      seg(g, a[0], a[1], b[0], b[1], 2, '#7a7a76');
      // 铁格栅盖（只盖了几段）
      for (var gi = 0; gi < 4; gi++) {
        var X0 = 700 + gi * 300, X1 = X0 + 150, gp = floorQuad(R, X0, X1, 1.03, 1.15);
        fillP(g, gp, '#2a2826');
        if (q.model >= 1) for (var bb = 0; bb <= 10; bb++) { var X = lerp(X0, X1, bb / 10), p0 = R.fp(X, 1.03), p1 = R.fp(X, 1.15); seg(g, p0[0], p0[1], p1[0], p1[1], 2.4, '#4a4642'); }
        var r0 = R.fp(X0, 1.15), r1 = R.fp(X1, 1.15); seg(g, r0[0], r0[1], r1[0], r1[1], 3, '#5a5650');
        var t0 = R.fp(X0, 1.03), t1 = R.fp(X1, 1.03); seg(g, t0[0], t0[1], t1[0], t1[1], 2, '#3a3632');
        if (q.model >= 1) { g.fillStyle = K.rgba('#5a3a26', 0.2); K.poly(g, gp); g.fill(); }
      }
    })();
    // 地面上的湿痕与苔
    if (!flood && q.model >= 1) for (var wp = 0; wp < 6; wp++) { var c0 = R.fp(400 + rnd() * 1300, 1.2 + rnd() * 0.3); ell(g, c0[0], c0[1], 60 + rnd() * 100, 8 + rnd() * 8, 'rgba(20,24,22,0.22)'); }
    if (flood) {
      waterSheet(g, q, R, 1.0, 6031, [
        { x: 920, w: 50, l: 210, c: '#ffd890', a: 0.4 }, { x: 1040, w: 110, l: 170, c: '#9ab8c4', a: 0.14 }, { x: 740, w: 110, l: 170, c: '#9ab0b8', a: 0.1 },
        { x: 1340, w: 110, l: 150, c: '#8aa0a8', a: 0.07 }, { x: 1640, w: 110, l: 140, c: '#8aa0a8', a: 0.05 }
      ]);
      // 门的倒影（暗绿的竖条，被波纹打碎）
      if (q.model >= 1) for (var rf = 0; rf < 4; rf++) for (var rl = 0; rl < 9; rl++) {
        var ry = 878 + rl * 14 + rl * rl * 1.5, rx = DOORS[rf] + 10 + Math.sin(rl * 2.1 + rf) * 10, rw = 220 + Math.sin(rl * 1.3) * 16;
        rect(g, rx, ry, rw, 5 + rl * 0.6, K.rgba('#4a5a54', 0.24 - rl * 0.022));
      }
    }
    // ---- 上楼的水泥台阶（锚点 steps 0-480）：沿墙往左升 ----
    (function () {
      var Xs = 540, run = 78, rise = 52, n = 10, kB = 1.0, kF = 1.3;
      function P(X, h, k) { return R.p(X, R.by1 - h, k); }
      // 台阶上方的墙：楼梯井的开口（上层透下来的冷光）
      var o0 = R.p(-200, R.by, 1), o1 = R.p(Xs - n * run + 160, R.by, 1);
      fillP(g, [o0[0], o0[1], o1[0], o1[1], o1[0] + 20, 0, o0[0], 0], '#1a1c20');
      for (var i = n - 1; i >= 0; i--) {
        var Xa = Xs - (i + 1) * run, Xb = Xs - i * run, h0 = i * rise, h1 = (i + 1) * rise;
        // 踢面（朝右）
        var r0 = P(Xb, h0, kB), r1 = P(Xb, h1, kB), r2 = P(Xb, h1, kF), r3 = P(Xb, h0, kF);
        K.poly(g, [r0[0], r0[1], r1[0], r1[1], r2[0], r2[1], r3[0], r3[1]]); texFill(g, q, '#6a6a66', TX.conc);
        fillP(g, [r0[0], r0[1], r1[0], r1[1], r2[0], r2[1], r3[0], r3[1]], lo(0.22 + i * 0.02));
        // 踏面（只画在视平线以下）
        var Y = R.by1 - h1;
        if (Y > R.vy - 2) {
          var t0 = P(Xa, h1, kB), t1 = P(Xb, h1, kB), t2 = P(Xb, h1, kF), t3 = P(Xa, h1, kF);
          K.poly(g, [t0[0], t0[1], t1[0], t1[1], t2[0], t2[1], t3[0], t3[1]]); texFill(g, q, '#9a9a94', TX.concF);
          fillP(g, [t0[0], t0[1], t1[0], t1[1], t2[0], t2[1], t3[0], t3[1]], hi(0.1));
          seg(g, t1[0], t1[1], t2[0], t2[1], 2, hi(0.25));
          // 磨损的踏面中央
          if (q.model >= 1) { var mm = P((Xa + Xb) / 2, h1, (kB + kF) / 2); ell(g, mm[0], mm[1], run * 0.3 * 1.15, 4, 'rgba(20,20,20,0.15)'); }
        }
      }
      // 近侧的侧面（锯齿轮廓）
      var side = [];
      var b0 = P(Xs, 0, kF); side.push(b0[0], b0[1]);
      for (var j = 0; j < n; j++) { var A = P(Xs - j * run, (j + 1) * rise, kF), B = P(Xs - (j + 1) * run, (j + 1) * rise, kF); side.push(A[0], A[1], B[0], B[1]); }
      var e0 = P(Xs - n * run, 0, kF); side.push(e0[0], e0[1]);
      K.poly(g, side); texFill(g, q, '#6a6a64', TX.conc); K.poly(g, side); g.fillStyle = K.lin(g, 0, 300, 0, 1000, [lo(0.05), lo(0.4)]); g.fill();
      for (var ed = 0; ed < n; ed++) { var EA = P(Xs - ed * run, (ed + 1) * rise, kF), EB = P(Xs - (ed + 1) * run, (ed + 1) * rise, kF); seg(g, EA[0], EA[1], EB[0], EB[1], 2, hi(0.3)); seg(g, EA[0], EA[1], EA[0], P(Xs - ed * run, ed * rise, kF)[1], 1.5, lo(0.35)); }
      if (q.model >= 1) { K.poly(g, side); texOver(g, q, TX.stain, 'multiply', 0.2); }
      // 扶手（铁管，靠近侧）
      var hp = [];
      for (var hI = 0; hI <= n; hI++) { var Pq = P(Xs - hI * run + run * 0.5, hI * rise + 150, kF - 0.02); hp.push(Pq); }
      for (var hs = 0; hs < hp.length - 1; hs++) seg(g, hp[hs][0], hp[hs][1], hp[hs + 1][0], hp[hs + 1][1], 7, '#2a2c2c');
      for (var hs2 = 0; hs2 < hp.length - 1; hs2++) seg(g, hp[hs2][0], hp[hs2][1] - 2, hp[hs2 + 1][0], hp[hs2 + 1][1] - 2, 2, hi(0.2));
      for (var pI = 0; pI <= n; pI += 3) { var top = hp[pI], bot = P(Xs - pI * run + run * 0.5, pI * rise + rise, kF - 0.02); seg(g, top[0], top[1], bot[0], bot[1], 5, '#262828'); }
      if (flood) { var w0 = P(Xs, 0, kF), w1 = P(Xs - 3 * run, 0, kF); seg(g, w0[0], w0[1] - 4, w1[0], w1[1] - 4, 6, 'rgba(30,44,50,0.4)'); }
      if (q.light >= 1) K.contact(g, b0[0] - 120, b0[1], 220, 12, 0.5);
    })();
    // ---- 灯泡（锚点 bulb 880-960 × 16-96）----
    var B1 = bareBulb(g, q, 920, 58, { r: 14, top: 0, cage: true });
    var B2 = bareBulb(g, q, 1560, 128, { r: 9, top: R.cp(1560, 1.08)[1], off: true });
    // ---- 送饭口喷水（flood）----
    var S2 = DR[1].slot;
    if (flood) {
      // 送饭口盖板被冲开
      rect(g, S2[0], S2[1], S2[2], S2[3], '#0a0c0c');
      fillP(g, [S2[0] + 2, S2[1] + S2[3], S2[0] + S2[2] - 2, S2[1] + S2[3], S2[0] + S2[2] + 4, S2[1] + S2[3] + 40, S2[0] - 4, S2[1] + S2[3] + 40], '#3a4642');
      // 门面上流下的水
      g.fillStyle = K.lin(g, 0, S2[1], 0, 870, ['rgba(170,200,210,0.3)', 'rgba(170,200,210,0.1)']); g.fillRect(S2[0] + 10, S2[1] + S2[3], S2[2] - 20, 870 - S2[1] - S2[3]);
      var jf = R.fp(1060, 1.36);
      waterJet(g, q, S2[0] + S2[2] / 2, S2[1] + S2[3] - 8, S2[2] - 16, jf[0], jf[1], 6041);
    }
    // ---- 光照 ----
    lightMap(g, q, '#2e3036', [
      { x: 920, y: 200, r: 760, ry: 620, c: '#ffd8a0', i: 0.62 },
      { x: 920, y: 700, r: 600, ry: 300, c: '#ffe0b0', i: 0.22, q: 1 },
      { x: 140, y: 300, r: 420, ry: 520, c: '#b8c8dc', i: 0.32 },
      { x: 1820, y: 560, r: 300, ry: 500, c: '#a8b4c4', i: 0.12 },
      { dark: [1500, 0, 1920, 0, 1920, 1080, 1500, 1080], a: 0.12 },
      { x: 900, y: 1000, r: 900, ry: 200, c: '#d8d0c0', i: 0.18 }
    ].concat(flood ? [{ x: 1040, y: 900, r: 420, ry: 140, c: '#c8dce4', i: 0.16 }] : []));
    bulbGlow(g, q, B1, 420, 0.3, '#ffc878');
    if (q.light >= 1) { K.glow(g, B2.x, B2.y, 60, '#8a8a80', 0.06); }
    shaft(g, q, [0, 0, 300, 0, 520, 900, 0, 900], '#c8d4e4', 0.035, 0, 0, 0, 900);
    if (flood && q.light >= 1) glowOn(g, function () { g.fillStyle = K.rad(g, S2[0] + S2[2] / 2, S2[1] + 40, 4, 160, ['rgba(220,236,244,0.18)', 'rgba(220,236,244,0)']); g.fillRect(S2[0] - 160, S2[1] - 120, 420, 360); });
    floorSheen(g, q, R, 920, 120, '#ffd8a0', flood ? 0.12 : 0.05);
    dust(g, q, 6051, 30, 700, 60, 500, 500, '#f0e4cc', 0.22);
    finish(g, q, { vig: 0.62, tint: '#e4eaee' });
  }
  DM.HDBG.def('punish_corridor', {
    draw: function (g, q, v) { drawCorridor(g, q, v === 'flood'); },
    lights: function (v) {
      var L = [LT(920, 62, 380, '#ffc878', 0.6, 0.06, 'bulb'), LT(160, 200, 300, '#b8c8dc', 0.25, 0, 'window')];
      if (v === 'flood') L.push(LT(1040, 900, 200, '#c8dce4', 0.15, 0.2, 'water'));
      return L;
    },
    key: { x: -0.2, color: '#ffd8a8', amb: '#2a2c32', rim: 0.35 },
    outdoor: false
  });

  /* ================================================================
   * 惩罚房 punish_cell —— 两米见方的水泥暗房：没有窗，天花角落的铁格栅采光井漏下一点灰光；
   * 靠左墙的铁床，地上的排水孔，右墙的厚铁门（送饭口从里面看只是一个小方孔）
   * variant flood：水淹到墙的一半，浑浊，采光井的光在水面上碎成一片
   * ================================================================ */
  function drawCell(g, q, flood) {
    setKey(0.3);
    var R = PR(900, 430, 420, 170, 1480, 760), rnd = K.rng(7001);
    shell(g, q, R, {
      back: { col: '#82827c', t: TX.conc, over: TX.stain, overA: 0.16 },
      side: { col: '#7a7a74', t: TX.conc, over: TX.stain, overA: 0.14 },
      ceil: { col: '#4a4a48', t: TX.concD }, sideL: 0.45, sideR: 0.5
    });
    // 模板浇筑的接缝（水平）
    for (var fj = 1; fj < 4; fj++) {
      var v = fj / 4, y = lerp(R.by, R.by1, v);
      seg(g, R.bx, y, R.bx1, y, 1.6, lo(0.3));
      var l0 = R.wL(R.bx, v), l1 = R.wL(0, v), r0 = R.wR(R.bx1, v), r1 = R.wR(W, v);
      seg(g, l0[0], l0[1], l1[0], l1[1], 1.8, lo(0.3)); seg(g, r0[0], r0[1], r1[0], r1[1], 1.8, lo(0.3));
    }
    // 墙上的水渍、墙脚的霉
    if (q.model >= 1) for (var s = 0; s < M(q, 0, 10, 18); s++) {
      var sx = R.bx + rnd() * (R.bx1 - R.bx), sh = 80 + rnd() * 240, sy = R.by + rnd() * 120;
      g.fillStyle = K.lin(g, 0, sy, 0, sy + sh, [K.rgba('#2a2a24', 0.28), K.rgba('#2a2a24', 0)]); g.fillRect(sx, sy, 3 + rnd() * 10, sh);
    }
    g.fillStyle = K.lin(g, 0, R.by1 - 90, 0, R.by1, [K.rgba('#26302a', 0), K.rgba('#26302a', 0.4)]); g.fillRect(R.bx, R.by1 - 90, R.bx1 - R.bx, 90);
    // 刻在墙上的划痕（数日子的竖道）
    if (q.model >= 1) {
      var tf = sideMap(R, 'L', 330, 120, 0.42, 0.56);
      for (var tg = 0; tg < 4; tg++) for (var tl = 0; tl < 5; tl++) {
        var u = 0.08 + tg * 0.22 + tl * 0.035;
        if (tl < 4) mapSeg(g, tf, u, 0.1, u, 0.9, 1.6, hi(0.16)); else mapSeg(g, tf, u - 0.15, 0.75, u + 0.01, 0.25, 1.6, hi(0.16));
      }
    }
    // ---- 采光井（锚点 1200-1520 × 0-160，天花角落）----
    var LW = { X0: 1150, X1: 1380, k0: 1.08, k1: 1.62 };
    (function () {
      var c = ceilQuad(R, LW.X0, LW.X1, LW.k0, LW.k1);
      // 井的内壁（往上看）
      var up = 0.55, d = [];
      for (var i = 0; i < 4; i++) { var px = c[i * 2], py = c[i * 2 + 1]; d.push(lerp(px, 1260, 0.12), py - 46); }
      fillP(g, c, '#2a2e34');
      fillP(g, [c[0], c[1], c[2], c[3], d[2], d[3], d[0], d[1]], '#3a4048');
      fillP(g, [c[2], c[3], c[4], c[5], d[4], d[5], d[2], d[3]], '#2e3238');
      fillP(g, [c[6], c[7], c[0], c[1], d[0], d[1], d[6], d[7]], '#4a5058');
      fillP(g, [d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7]], K.lin(g, 0, d[1], 0, d[5], ['#9aa8b6', '#6a7684']));
      void up;
      // 铁格栅
      g.save(); K.poly(g, c); g.clip();
      for (var b = 0; b <= 7; b++) { var X = lerp(LW.X0, LW.X1, b / 7), p0 = R.cp(X, LW.k0), p1 = R.cp(X, LW.k1); seg(g, p0[0], p0[1], p1[0], p1[1], 6, '#1a1a1c'); seg(g, p0[0] + 2, p0[1], p1[0] + 3, p1[1], 1.5, hi(0.15)); }
      for (var b2 = 0; b2 <= 5; b2++) { var kk = 1 / lerp(1 / LW.k0, 1 / LW.k1, b2 / 5), a0 = R.cp(LW.X0, kk), a1 = R.cp(LW.X1, kk); seg(g, a0[0], a0[1], a1[0], a1[1], 5 * kk / 1.3, '#1e1e20'); }
      g.restore();
      // 框
      g.beginPath(); g.moveTo(c[0], c[1]); for (var j = 1; j < 4; j++) g.lineTo(c[j * 2], c[j * 2 + 1]); g.closePath(); stroke(g, 8, '#2a2622');
      // 滴水
      if (q.model >= 1) for (var dr = 0; dr < 5; dr++) { var dp = R.cp(lerp(LW.X0, LW.X1, 0.1 + dr * 0.2), LW.k1 - 0.02); seg(g, dp[0], dp[1], dp[0], dp[1] + 10 + dr * 3, 2, 'rgba(180,196,210,0.4)'); }
    })();
    // 天花的一盏（坏掉的）灯座
    (function () { var p = R.cp(900, 1.2); rect(g, p[0] - 22, p[1], 44, 10, '#2a2a2a'); circle(g, p[0], p[1] + 16, 9, '#3a3a38'); seg(g, p[0] - 30, p[1] + 5, p[0] - 300, p[1] + 5, 2, '#1e1e1e'); })();
    // ---- 铁门（右墙，锚点 door 1600-1880；slot 1672-1792 × 480-536）----
    var DF;
    (function () {
      var x0 = 1610, x1 = 1870, v0 = 0.1;
      var fr = sideMap(R, 'R', x0 - 26, x1 + 34, v0 - 0.04, 1);
      mapPoly(g, fr, [0, 0, 1, 0, 1, 1, 0, 1]); texFill(g, q, '#2e3230', TX.paintD);
      var f = DF = sideMap(R, 'R', x0, x1, v0, 1);
      mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); texFill(g, q, '#52605a', TX.paintG);
      var a = f(0, 0), b = f(1, 0);
      mapPoly(g, f, [0, 0, 1, 0, 1, 1, 0, 1]); g.fillStyle = K.lin(g, a[0], 0, b[0], 0, [lo(0.25), lo(0.02)]); g.fill();
      // 加强筋与铆钉
      mapRect(g, f, 0.02, 0.32, 0.98, 0.345, lo(0.25)); mapRect(g, f, 0.02, 0.7, 0.98, 0.715, lo(0.25));
      mapSeg(g, f, 0.02, 0.32, 0.98, 0.32, 1.5, hi(0.12)); mapSeg(g, f, 0.02, 0.7, 0.98, 0.7, 1.5, hi(0.12));
      if (q.model >= 1) for (var r = 0; r < 12; r++) { var pa = f(0.05, 0.04 + r * 0.084), pb = f(0.95, 0.04 + r * 0.084); circle(g, pa[0], pa[1], 3.5, '#2a302e'); circle(g, pb[0], pb[1], 4, '#2a302e'); circle(g, pb[0] - 1, pb[1] - 1, 2, hi(0.18)); }
      // 锈迹
      if (q.model >= 1) for (var rs = 0; rs < 8; rs++) { var u = 0.1 + rnd() * 0.8, w0 = 0.15 + rnd() * 0.6; mapRect(g, f, u, w0, u + 0.012, w0 + 0.05 + rnd() * 0.15, K.rgba('#6a4026', 0.4)); }
      // 窥视孔（外面盖着，只有一圈）
      var pp = f(0.47, 0.17); circle(g, pp[0], pp[1], 12, '#262a28'); circle(g, pp[0], pp[1], 6, '#121413');
      // 送饭口：里面看只是一个方孔，外面的灯光漏进来一点
      mapRect(g, f, 0.22, 0.455, 0.72, 0.545, '#202422');
      mapRect(g, f, 0.25, 0.47, 0.69, 0.53, '#0a0b0a');
      mapRect(g, f, 0.27, 0.48, 0.67, 0.52, flood ? 'rgba(80,110,110,0.6)' : 'rgba(140,110,70,0.55)');
      // 门缝
      mapRect(g, f, 0, 0.99, 1, 1, flood ? '#0e1414' : 'rgba(150,120,80,0.6)');
      mapSeg(g, f, 1, 0, 1, 1, 2, flood ? '#0e1414' : 'rgba(150,120,80,0.45)');
    })();
    // ---- 地面 + 排水孔（锚点 drain 880-1000 × 880-936）----
    slabFloor(g, q, R, { far: '#3a3a38', near: '#5a5a56', t: TX.concF, ta: 0.85 });
    shellAO(g, q, R, 0.5);
    (function () {
      var c = R.fp(928, 1.45);
      ell(g, c[0], c[1], 64, 22, '#2e2e2c'); ell(g, c[0], c[1] - 1, 54, 17, '#121212');
      if (q.model >= 1) for (var b = -3; b <= 3; b++) seg(g, c[0] + b * 13, c[1] - 15 + Math.abs(b) * 1.5, c[0] + b * 13, c[1] + 15 - Math.abs(b) * 1.5, 3.4, '#3e3a36');
      ell(g, c[0], c[1] - 2, 54, 17, null);
      g.beginPath(); K.ellipse(g, c[0], c[1], 58, 19); stroke(g, 2.5, '#4a4642');
      // 积水的暗环
      if (!flood) ell(g, c[0] + 10, c[1] + 6, 150, 34, 'rgba(18,22,22,0.25)');
    })();
    // ---- 铁床（锚点 bed 160-880 × 640-840）：靠左墙 ----
    (function () {
      var X0 = 430, X1 = 770, k0 = 1.02, k1 = 1.55, h = 132, col = '#3a3e3e';
      function P(X, hh, k) { return R.p(X, R.by1 - hh, k); }
      if (q.light >= 1) { var cc = P((X0 + X1) / 2, 0, (k0 + k1) / 2); K.contact(g, cc[0], cc[1], 300, 40, 0.5); }
      // 腿
      var legs = [[X1, k0], [X0, k1], [X1, k1]];
      for (var i = 0; i < legs.length; i++) { var a = P(legs[i][0], h, legs[i][1]), b = P(legs[i][0], 0, legs[i][1]), lw = 9 * legs[i][1]; g.fillStyle = cylGrad(g, a[0] - lw / 2, lw, col); g.fillRect(a[0] - lw / 2, a[1], lw, b[1] - a[1]); }
      // 床头（远端，铁管框）
      var t0 = P(X0, h + 110, k0), t1 = P(X1, h + 110, k0);
      seg(g, t0[0], t0[1], t1[0], t1[1], 7, col);
      for (var bb = 0; bb <= 6; bb++) { var X = lerp(X0, X1, bb / 6), u0 = P(X, h + 110, k0), u1 = P(X, h, k0); seg(g, u0[0], u0[1], u1[0], u1[1], bb % 6 ? 3 : 7, col); }
      // 床架（侧梁）
      var s0 = P(X0, h, k0), s1 = P(X1, h, k0), s2 = P(X1, h, k1), s3 = P(X0, h, k1);
      // 薄草垫
      var m0 = P(X0 + 6, h + 30, k0 + 0.01), m1 = P(X1 - 6, h + 30, k0 + 0.01), m2 = P(X1 - 6, h + 30, k1 - 0.02), m3 = P(X0 + 6, h + 30, k1 - 0.02);
      K.poly(g, [m0[0], m0[1], m1[0], m1[1], m2[0], m2[1], m3[0], m3[1]]); texFill(g, q, '#6a6458', TX.straw);
      fillP(g, [m0[0], m0[1], m1[0], m1[1], m2[0], m2[1], m3[0], m3[1]], K.lin(g, 0, m0[1], 0, m2[1], [lo(0.1), hi(0.1)]));
      var mf0 = P(X0 + 6, h, k1 - 0.02), mf1 = P(X1 - 6, h, k1 - 0.02);
      fillP(g, [m3[0], m3[1], m2[0], m2[1], mf1[0], mf1[1], mf0[0], mf0[1]], '#5e5a50'); seg(g, m3[0], m3[1], m2[0], m2[1], 2, hi(0.18));
      var mr = P(X1 - 6, h, k0 + 0.01); fillP(g, [m1[0], m1[1], m2[0], m2[1], mf1[0], mf1[1], mr[0], mr[1]], '#6a665a');
      // 草垫上的缝线
      if (q.model >= 1) for (var st = 1; st < 5; st++) { var kq = lerp(k0 + 0.01, k1 - 0.02, st / 5), sa = P(X0 + 6, h + 22, kq), sb = P(X1 - 6, h + 22, kq); seg(g, sa[0], sa[1], sb[0], sb[1], 1.2, lo(0.25)); }
      // 叠好的毯子
      var bl0 = P(X0 + 40, h + 30, k0 + 0.05), bl1 = P(X1 - 40, h + 30, k0 + 0.05), bl2 = P(X1 - 40, h + 30, k0 + 0.2), bl3 = P(X0 + 40, h + 30, k0 + 0.2);
      var bh = 30;
      fillP(g, [bl3[0], bl3[1] - bh, bl2[0], bl2[1] - bh, bl2[0], bl2[1], bl3[0], bl3[1]], '#3a3a44');
      fillP(g, [bl0[0], bl0[1] - bh, bl1[0], bl1[1] - bh, bl2[0], bl2[1] - bh, bl3[0], bl3[1] - bh], '#4e4e5a');
      for (var fl = 1; fl < 3; fl++) seg(g, bl3[0], bl3[1] - bh * fl / 3, bl2[0], bl2[1] - bh * fl / 3, 1.2, lo(0.4));
      // 侧梁（近侧）
      seg(g, s3[0], s3[1], s2[0], s2[1], 9, col); seg(g, s3[0], s3[1] - 3, s2[0], s2[1] - 3, 2, hi(0.18));
      seg(g, s1[0], s1[1], s2[0], s2[1], 8, K.shade(col, 0.1)); seg(g, s0[0], s0[1], s1[0], s1[1], 6, K.shade(col, -0.2));
      // 床尾（近端，矮）
      var e0 = P(X0, h + 50, k1), e1 = P(X1, h + 50, k1);
      seg(g, e0[0], e0[1], e1[0], e1[1], 9, col); seg(g, e0[0], e0[1] - 3, e1[0], e1[1] - 3, 2, hi(0.2));
      for (var eb = 1; eb < 5; eb++) { var X2 = lerp(X0, X1, eb / 5), v0p = P(X2, h + 50, k1), v1p = P(X2, h, k1); seg(g, v0p[0], v0p[1], v1p[0], v1p[1], 3.5, col); }
      var nl = P(X0, h + 50, k1), nb = P(X0, 0, k1); g.fillStyle = cylGrad(g, nl[0] - 6, 12, col); g.fillRect(nl[0] - 6, nl[1], 12, nb[1] - nl[1]);
      void s0;
    })();
    // 地上的铁皮杯
    (function () { var c = R.fp(1120, 1.62); if (q.light >= 1) K.contact(g, c[0], c[1], 30, 6, 0.6); g.fillStyle = cylGrad(g, c[0] - 18, 36, '#7a7c78'); g.fillRect(c[0] - 18, c[1] - 40, 36, 40); ell(g, c[0], c[1] - 40, 18, 6, '#2a2a28'); g.beginPath(); g.arc(c[0] + 22, c[1] - 22, 10, -PI / 2, PI / 2); stroke(g, 3, '#5a5c58'); })();
    // ---- 积水（flood）----
    var WY = lerp(R.by, R.by1, 0.5);
    if (flood) {
      var wl0 = R.wL(R.bx, 0.5), wl1 = R.wL(0, 0.5), wr0 = R.wR(R.bx1, 0.5), wr1 = R.wR(W, 0.5);
      var poly = [wl1[0], wl1[1], wl0[0], wl0[1], wr0[0], wr0[1], wr1[0], wr1[1], W, H, 0, H];
      // 水下：压暗、偏青绿
      g.save(); g.globalCompositeOperation = 'multiply'; fillP(g, poly, '#7a9894'); g.restore();
      fillP(g, poly, K.lin(g, 0, WY, 0, H, [[0, 'rgba(60,80,80,0.7)'], [0.08, 'rgba(46,66,66,0.42)'], [0.5, 'rgba(36,54,54,0.3)'], [1, 'rgba(28,42,42,0.36)']]));
      // 浑浊的悬浮物
      if (q.model >= 1) for (var pm = 0; pm < M(q, 0, 60, 140); pm++) { var px = rnd() * W, py = WY + 20 + rnd() * (H - WY); circle(g, px, py, 0.8 + rnd() * 1.6, K.rgba('#8a9a90', 0.1 + rnd() * 0.15)); }
      // 水面（几乎平视）：靠近水线的一条反光带
      var sp = [wl1[0], wl1[1], wl0[0], wl0[1], wr0[0], wr0[1], wr1[0], wr1[1], W, R.vy + (WY - R.vy) * 2.2, 0, R.vy + (WY - R.vy) * 2.2];
      fillP(g, sp, K.lin(g, 0, WY, 0, R.vy + (WY - R.vy) * 2.2, ['rgba(120,140,140,0.45)', 'rgba(70,90,92,0.3)']));
      // 水面的波纹
      if (q.model >= 1) for (var rp = 0; rp < M(q, 0, 30, 60); rp++) { var rk = 1 + rnd() * 0.9, ry = R.vy + (WY - R.vy) * rk, rx = rnd() * W, rw = (40 + rnd() * 120) * rk; seg(g, rx, ry, rx + rw, ry, 1, K.rgba('#c8d8dc', 0.08 + rnd() * 0.14)); }
      // 水线（墙上湿的深色带 + 亮边）
      seg(g, wl1[0], wl1[1], wl0[0], wl0[1], 2, 'rgba(200,220,224,0.35)'); seg(g, wl0[0], wl0[1], wr0[0], wr0[1], 2, 'rgba(200,220,224,0.35)'); seg(g, wr0[0], wr0[1], wr1[0], wr1[1], 2, 'rgba(200,220,224,0.35)');
      var wetTop = lerp(R.by, R.by1, 0.42);
      g.fillStyle = K.lin(g, 0, wetTop, 0, WY, ['rgba(20,24,24,0)', 'rgba(20,24,24,0.35)']); g.fillRect(R.bx, wetTop, R.bx1 - R.bx, WY - wetTop);
      // 漂着的草屑
      if (q.model >= 1) for (var fs = 0; fs < 18; fs++) { var fk = 1 + rnd() * 0.8, fy = R.vy + (WY - R.vy) * fk, fx = 300 + rnd() * 1000; seg(g, fx, fy, fx + (8 + rnd() * 16) * fk, fy + (rnd() - 0.5) * 2, 1.4, 'rgba(150,140,100,0.5)'); }
    }
    // ---- 光照 ----
    var lwC = R.cp((LW.X0 + LW.X1) / 2, (LW.k0 + LW.k1) / 2);
    lightMap(g, q, '#363a44', [
      { x: lwC[0], y: lwC[1] + 60, r: 820, ry: 900, c: '#b8c8d8', i: 0.7 },
      { x: lwC[0] - 120, y: 860, r: 560, ry: 240, c: '#b8c8d8', i: 0.4, q: 1 },
      { x: 1740, y: 520, r: 260, ry: 180, c: flood ? '#8ab0b0' : '#ffc890', i: 0.2 },
      { x: 600, y: 640, r: 760, ry: 520, c: '#9aa8b8', i: 0.3 },
      { x: 900, y: 1020, r: 1000, ry: 240, c: '#9aa8b8', i: 0.22 }
    ]);
    // 采光井的光柱
    var fl0 = R.fp(LW.X0 - 40, LW.k0 + 0.1), fl1 = R.fp(LW.X1 - 40, LW.k1 - 0.1);
    var c0 = R.cp(LW.X0, LW.k0), c1 = R.cp(LW.X1, LW.k0), c3 = R.cp(LW.X0, LW.k1), c2 = R.cp(LW.X1, LW.k1);
    var botY = flood ? R.vy + (WY - R.vy) * 1.4 : fl1[1];
    shaft(g, q, [c0[0], c0[1], c1[0], c1[1], c2[0] + 10, c2[1], fl1[0] + 80, botY, fl0[0] - 60, botY], '#d0dcea', 0.07, 0, c0[1], 0, botY);
    glowOn(g, function () {
      var a = q.light >= 1 ? 0.28 : 0.18;
      g.fillStyle = K.rad(g, (c0[0] + c2[0]) / 2, (c0[1] + c2[1]) / 2 - 20, 4, 200, [K.rgba('#d8e4f0', a), K.rgba('#d8e4f0', 0)]); g.fillRect((c0[0] + c2[0]) / 2 - 200, 0, 400, 260);
      if (flood) {
        // 水面上碎开的光斑
        var sx = (fl0[0] + fl1[0]) / 2 - 20, sy = R.vy + (WY - R.vy) * 1.35;
        g.fillStyle = K.rad(g, sx, sy, 4, 220, [K.rgba('#dce8f0', 0.32), K.rgba('#dce8f0', 0)]); g.save(); g.translate(sx, sy); g.scale(1, 0.12); g.fillRect(-220, -220, 440, 440); g.restore();
        var rr = K.rng(7051);
        for (var i = 0; i < M(q, 6, 16, 30); i++) { var px = sx + (rr() - 0.5) * 320, py = sy + (rr() - 0.5) * 14, pw = 10 + rr() * 30; seg(g, px, py, px + pw, py, 1.5, K.rgba('#eef4f8', 0.2 + rr() * 0.3)); }
      } else {
        var sx2 = (fl0[0] + fl1[0]) / 2, sy2 = (fl0[1] + fl1[1]) / 2;
        g.fillStyle = K.rad(g, sx2, sy2, 4, 260, [K.rgba('#c8d4e0', 0.12), K.rgba('#c8d4e0', 0)]); g.save(); g.translate(sx2, sy2); g.scale(1, 0.3); g.fillRect(-260, -260, 520, 520); g.restore();
      }
      // 送饭口漏进来的光
      if (DF) { var sp2 = DF(0.47, 0.5); g.fillStyle = K.rad(g, sp2[0], sp2[1], 2, 60, [K.rgba(flood ? '#a8c8c8' : '#ffc890', 0.25), K.rgba('#ffc890', 0)]); g.fillRect(sp2[0] - 60, sp2[1] - 60, 120, 120); }
    });
    dust(g, q, 7061, 30, c0[0] - 200, c0[1], 500, (flood ? WY : 800) - c0[1], '#e4ecf6', 0.3);
    finish(g, q, { vig: 0.6, inner: 0.4, tint: '#e8ecf0' });
  }
  DM.HDBG.def('punish_cell', {
    draw: function (g, q, v) { drawCell(g, q, v === 'flood'); },
    lights: function (v) {
      return [LT(1300, 90, 380, '#c8d4e4', v === 'flood' ? 0.45 : 0.4, 0, 'skylight'), LT(1730, 508, 60, v === 'flood' ? '#8ab0b0' : '#ffc890', 0.2, 0.05, 'slot')]
        .concat(v === 'flood' ? [LT(1150, 486, 240, '#dce8f0', 0.2, 0.25, 'water')] : []);
    },
    key: { x: 0.4, color: '#c8d4e4', amb: '#22242a', rim: 0.3 },
    outdoor: false
  });

})(typeof window !== 'undefined' ? window : globalThis);
