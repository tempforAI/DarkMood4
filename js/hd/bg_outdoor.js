/* DARK MOOD Ⅳ HD 背景：户外与回忆
 *   标题 title、地图 map、鹃川隧道 tunnel(+collapse)、正门·前庭 front_gate(+clear)、中庭 courtyard(+flood)、
 *   后巷 back_alley、不归桥 bridge(+past/+clear)、鹃川寺 temple(+past)、锯木厂遗址 sawmill(+past)、
 *   无缘墓 graves、集会（1994）rally、后山的墓地 grave_hill；以及 black / white。
 * ------------------------------------------------------------------
 * 设计坐标 1920x1080（locations.js 锚点 x4）。
 *   - 天空、河面等大面积柔和色调用 field()：小画布逐像素计算后平滑放大（分辨率随 q.model）；
 *   - 红砖墙用逐块的透视砖（bricks()），任何分辨率都清晰；纹理用 kit 的程序化平铺图（q.tex=0 时回退纯色）；
 *   - q.light：0 只有基本明暗；1 加 AO / 接触阴影 / 光池 / 水洼倒影；2 再加体积光、高光、雨幕、湿气光晕。
 * 舞台：2008 年 9 月，台风中的不归谷——低垂翻滚的乌云、湿透发亮的红砖、绿得发黑的杉林、涨水浑浊的鹃川。
 *   past 变体是 1994 年 8 月 15 日的盂兰盆夜（灯笼橙 × 靛蓝）；clear 变体是 9 月 24 日早晨，台风过后的晴空。
 * 兼容：ES5 + Canvas 2D 基础 API；确定性随机（K.rng 固定种子）；shadowBlur 只经 K.shadow。
 */
(function (root) {
  'use strict';
  var DM = root.DM = root.DM || {};
  var K = DM.HK;
  if (!K || !DM.HDBG) return;

  var W = 1920, H = 1080, PI = Math.PI, TAU = PI * 2;

  /* ======================= 数学 / 噪声 ======================= */
  function sat(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, v) { var t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); }

  var NP = new Uint8Array(512), NV = new Float32Array(256);
  (function () {
    var r = K.rng(40913), i;
    for (i = 0; i < 256; i++) { NP[i] = i; NV[i] = r(); }
    for (i = 255; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = NP[i]; NP[i] = NP[j]; NP[j] = t; }
    for (i = 0; i < 256; i++) NP[i + 256] = NP[i];
  })();
  function vn(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    xi &= 255; yi &= 255;
    var x1 = (xi + 1) & 255, y1 = (yi + 1) & 255;
    var a = NV[NP[NP[xi] + yi]], b = NV[NP[NP[x1] + yi]], c = NV[NP[NP[xi] + y1]], d = NV[NP[NP[x1] + y1]];
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct, seed) {
    var s = 0, amp = 0.5, n = 0, ox = (seed || 0) * 31.7, oy = (seed || 0) * 17.3, nx;
    for (var i = 0; i < oct; i++) {
      s += amp * vn(x + ox, y + oy); n += amp;
      nx = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = nx;
      amp *= 0.5; ox += 5.3; oy += 9.1;
    }
    return s / n;
  }

  /* ======================= 颜色 / 随机 ======================= */
  function C(c) { return K.rgb(c); }
  function mixc(a, b, t, al) { return K.mix(a, b, t, al); }
  function RNG(seed) { return K.rng(seed); }

  /* ======================= 场绘制 ======================= */
  function field(g, x, y, w, h, rw, rh, fn) {
    rw = Math.max(2, Math.round(rw)); rh = Math.max(2, Math.round(rh));
    var c = K.canvas(rw, rh), cx = c.getContext('2d'), im = cx.createImageData(rw, rh), d = im.data, o = [0, 0, 0, 255], k = 0;
    for (var j = 0; j < rh; j++) {
      var v = (j + 0.5) / rh;
      for (var i = 0; i < rw; i++) {
        o[3] = 255; fn((i + 0.5) / rw, v, o);
        d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = o[3]; k += 4;
      }
    }
    cx.putImageData(im, 0, 0);
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(c, x, y, w, h); g.restore();
  }
  function fres(q, base) { return Math.min(q.s, 1.1) * base * (q.model <= 0 ? 0.5 : q.model === 1 ? 0.78 : 1); }

  /* ======================= 材质 ======================= */
  function texFill(g, q, kind, opts, units, ox, oy, alpha, sx, sy, rot, mode, base) {
    var size = K.tileSize(q, base || units), tile = K.tex(kind, opts, size), pat = g.createPattern(tile, 'repeat');
    g.save();
    if (alpha !== undefined && alpha !== null) g.globalAlpha *= alpha;
    if (mode) g.globalCompositeOperation = mode;
    g.translate(ox || 0, oy || 0);
    if (rot) g.rotate(rot);
    var m = units / tile.width; g.scale(m * (sx || 1), m * (sy || 1));
    g.fillStyle = pat; g.fill();
    g.restore();
  }
  // 中性灰的共享纹理（overlay 叠在任意底色上）：全部背景共用同几张平铺图
  var NT = {
    wood:  ['wood', { c1: '#4a4a4a', c2: '#b4b4b4', planks: 4, seed: 8, ring: 2.2 }, 64],
    noise: ['noise', { c1: '#5a5a5a', c2: '#a6a6a6', scale: 8, oct: 4, seed: 3, contrast: 1.4 }, 128],
    fine:  ['noise', { c1: '#626262', c2: '#9e9e9e', scale: 16, oct: 3, seed: 5, contrast: 1.6 }, 64],
    rock:  ['rock', { c1: '#3c3c3c', c2: '#bcbcbc', seed: 61 }, 64],
    metal: ['metal', { c1: '#5c5c5c', c2: '#a8a8a8', seed: 17 }, 96],
    paper: ['paper', { c1: '#7a7a7a', c2: '#b0b0b0', seed: 19 }, 128],
    bark:  ['bark', { c1: '#3a3a3a', c2: '#b0b0b0', seed: 47 }, 64],
    plaster: ['plaster', { c1: '#707070', c2: '#a0a0a0', seed: 11, stain: 0.5 }, 128],
    fabric: ['fabric', { c1: '#6a6a6a', c2: '#a4a4a4', seed: 13, threads: 48 }, 64]
  };
  function grain(g, q, name, alpha, units, sx, sy, mode, ox, oy, rot) {
    if (q.tex <= 0) return;
    var t = NT[name];
    texFill(g, q, t[0], t[1], units || t[2], ox || 0, oy || 0, alpha === undefined ? 0.5 : alpha, sx, sy, rot || null, mode || 'overlay', t[2]);
  }
  function paint(g, q, style, name, alpha, units, sx, sy, rot) { fillP(g, style); if (name) grain(g, q, name, alpha, units, sx, sy, null, 0, 0, rot); }

  /* ======================= 路径 ======================= */
  function fillP(g, style, a) { g.save(); if (a !== undefined) g.globalAlpha *= a; g.fillStyle = style; g.fill(); g.restore(); }
  function strokeP(g, style, w, a) { g.save(); if (a !== undefined) g.globalAlpha *= a; g.strokeStyle = style; g.lineWidth = w; g.stroke(); g.restore(); }
  function rectP(g, x, y, w, h) { g.beginPath(); g.rect(x, y, w, h); }
  function addMode(g, mode, fn) { g.save(); g.globalCompositeOperation = mode; fn(); g.restore(); }
  function haze(g, x, y, w, h, color, a0, a1) {
    g.fillStyle = K.lin(g, 0, y, 0, y + h, [[0, K.rgba(color, a0)], [1, K.rgba(color, a1)]]);
    g.fillRect(x, y, w, h);
  }
  function ellArc(g, cx, cy, rx, ry, rot, a0, a1, ccw) {
    if (g.ellipse) { g.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot, a0, a1, ccw); return; }
    g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(1, ry / rx); g.arc(0, 0, rx, a0, a1, ccw); g.restore();
  }
  function smoothPath(g, pts, closed, noBegin) {
    var n = pts.length / 2;
    if (!noBegin) g.beginPath();
    if (n < 3) { g.moveTo(pts[0], pts[1]); for (var k = 1; k < n; k++) g.lineTo(pts[k * 2], pts[k * 2 + 1]); if (closed) g.closePath(); return; }
    if (closed) {
      g.moveTo((pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2);
      for (var i = 1; i <= n; i++) {
        var a = i % n, b = (i + 1) % n;
        g.quadraticCurveTo(pts[a * 2], pts[a * 2 + 1], (pts[a * 2] + pts[b * 2]) / 2, (pts[a * 2 + 1] + pts[b * 2 + 1]) / 2);
      }
      g.closePath();
    } else {
      g.moveTo(pts[0], pts[1]);
      for (var j = 1; j < n - 1; j++) g.quadraticCurveTo(pts[j * 2], pts[j * 2 + 1], (pts[j * 2] + pts[j * 2 + 2]) / 2, (pts[j * 2 + 1] + pts[j * 2 + 3]) / 2);
      g.lineTo(pts[(n - 1) * 2], pts[(n - 1) * 2 + 1]);
    }
  }
  function revPts(a) { var o = []; for (var i = a.length - 2; i >= 0; i -= 2) o.push(a[i], a[i + 1]); return o; }
  function densify(pts, step) {
    var out = [pts[0], pts[1]];
    for (var i = 2; i < pts.length; i += 2) {
      var ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1], d = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)), n = Math.max(1, Math.round(d / step));
      for (var k = 1; k <= n; k++) out.push(ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
    }
    return out;
  }
  function polyLen(P) { var L = 0; for (var i = 2; i < P.length; i += 2) L += Math.sqrt((P[i] - P[i - 2]) * (P[i] - P[i - 2]) + (P[i + 1] - P[i - 1]) * (P[i + 1] - P[i - 1])); return L; }
  function polyAt(P, t) {
    var L = polyLen(P) * sat(t), acc = 0;
    for (var i = 2; i < P.length; i += 2) {
      var dx = P[i] - P[i - 2], dy = P[i + 1] - P[i - 1], d = Math.sqrt(dx * dx + dy * dy);
      if (acc + d >= L || i === P.length - 2) { var f = d > 0 ? sat((L - acc) / d) : 0; return [P[i - 2] + dx * f, P[i - 1] + dy * f, dx / (d || 1), dy / (d || 1)]; }
      acc += d;
    }
    return [P[0], P[1], 1, 0];
  }
  // 起伏的山脊线：hf(t) 给出基准高度
  function ridge(x0, x1, step, hf, amp, seed, freq) {
    var pts = [];
    for (var x = x0; x <= x1 + 0.1; x += step) pts.push(x, hf((x - x0) / (x1 - x0)) - (fbm(x * (freq || 0.006), 3.7, 3, seed) - 0.5) * amp * 2);
    return pts;
  }
  function yOn(pts, x) { // 折线（x 递增）在 x 处的 y
    for (var i = 2; i < pts.length; i += 2) if (pts[i] >= x) { var t = (x - pts[i - 2]) / ((pts[i] - pts[i - 2]) || 1); return lerp(pts[i - 1], pts[i + 1], sat(t)); }
    return pts[pts.length - 1];
  }
  function sign(g, str, x, y, size, color, o) { K.text(g, str, x, y, size, color, o || {}); }
  // 竖排文字
  function vtext(g, str, x, y, size, color, o) {
    for (var i = 0; i < str.length; i++) K.text(g, str.charAt(i), x, y + i * size * 1.12, size, color, o || {});
  }

  /* ======================= 天空 ======================= */
  // 通用云天：渐变 + 域扭曲 fbm 云层（有受光面与背光面）+ 一处亮的云隙（gx,gy）。
  // o: x y w h top hor cd(云暗部) cm(云中间) cl(云亮部) glow gs(云隙强度) gx gy gw cover slant sx sy seed stars
  var SKY_STORM = { top: '#2c333c', hor: '#7c858e', cd: '#1f252d', cm: '#434b55', cl: '#9aa3ac', glow: '#c4cbd2' };
  var SKY_NIGHT94 = { top: '#0a0c26', hor: '#2a2c5a', cd: '#0c0e28', cm: '#1c1f44', cl: '#4a4a7a', glow: '#6a5a8a' };
  var SKY_CLEAR = { top: '#2f6fb8', hor: '#bcdcf0', cd: '#c8d4e4', cm: '#eef3f8', cl: '#ffffff', glow: '#fffaf0' };
  function skyField(g, q, o) {
    var X = o.x || 0, Y = o.y || 0, Wd = o.w || W, Hd = o.h || 600, seed = o.seed || 1;
    var P = o.pal || SKY_STORM;
    var top = C(o.top || P.top), hor = C(o.hor || P.hor), cd = C(o.cd || P.cd), cm = C(o.cm || P.cm), cl = C(o.cl || P.cl), gc = C(o.glow || P.glow);
    var cover = o.cover === undefined ? 0.65 : o.cover, slant = o.slant || 0, gx = o.gx === undefined ? 0.5 : o.gx, gy = o.gy === undefined ? 0.3 : o.gy;
    var gw = o.gw || 0.22, gs = o.gs === undefined ? 0.5 : o.gs, sxk = o.sx || 1.3, syk = o.sy || 3.4, ca = o.ca === undefined ? 1 : o.ca;
    if (q.model <= 0) {
      g.fillStyle = K.lin(g, 0, Y, 0, Y + Hd, [o.top || P.top, mixc(o.top || P.top, o.hor || P.hor, 0.5), o.hor || P.hor]); g.fillRect(X, Y, Wd, Hd);
      var r0 = RNG(seed);
      if (gs > 0) K.glow(g, X + gx * Wd, Y + gy * Hd, Hd * gw * 3, o.glow || P.glow, gs * 0.5, 'source-over');
      for (var i = 0; i < 8; i++) K.blob(g, X + r0() * Wd, Y + Hd * (0.05 + r0() * 0.6), 160 + r0() * 240, i % 3 ? (o.cd || P.cd) : (o.cl || P.cl), 0.25 * cover + 0.05);
      return;
    }
    var oct = K.byModel(q, 3, 4, 5), asp = Wd / Hd, r = fres(q, q.model >= 2 ? 0.17 : 0.14), lit = q.light > 0;
    var lx = o.lx === undefined ? -0.05 : o.lx, ly = o.ly === undefined ? -0.12 : o.ly;
    field(g, X, Y, Wd, Hd, Wd * r, Hd * r, function (u, v, out) {
      var t = Math.pow(v, o.pow || 1);
      var R = top[0] + (hor[0] - top[0]) * t, G = top[1] + (hor[1] - top[1]) * t, B = top[2] + (hor[2] - top[2]) * t;
      var dx = (u - gx) * asp, dy = (v - gy), d2 = dx * dx * 0.5 + dy * dy * 2.2, gd = Math.exp(-d2 / (gw * gw));
      R += (gc[0] - R) * gd * gs; G += (gc[1] - G) * gd * gs; B += (gc[2] - B) * gd * gs;
      var px = u * asp * sxk + v * slant, py = v * syk, w1 = fbm(px * 0.45, py * 0.6, 2, seed + 3) - 0.5;
      px += w1 * 1.8; py += w1 * 0.7;
      var n = fbm(px, py, oct, seed), th = 0.62 - cover * 0.3 + gd * 0.22 * gs;
      var dens = sstep(th - 0.09, th + 0.07, n) * ca;
      if (dens > 0.002) {
        var thick = sat((n - th) * 3.2), l = 0;
        if (lit) l = (n - fbm(px + lx, py + ly, oct, seed)) * 6;
        var cr = cm[0] + (cd[0] - cm[0]) * thick, cg = cm[1] + (cd[1] - cm[1]) * thick, cb = cm[2] + (cd[2] - cm[2]) * thick;
        var le = sat(-l) * (0.35 + 0.65 * Math.min(1, gd * 2 + 0.25));
        cr += (cl[0] - cr) * le; cg += (cl[1] - cg) * le; cb += (cl[2] - cb) * le;
        if (l > 0) { var sh = sat(l) * 0.3; cr *= 1 - sh; cg *= 1 - sh; cb *= 1 - sh * 0.8; }
        var rim = (1 - thick) * gd * gs * 0.8;
        cr += (gc[0] - cr) * rim; cg += (gc[1] - cg) * rim; cb += (gc[2] - cb) * rim;
        var hz = v * v * (o.hzk === undefined ? 0.6 : o.hzk);
        cr += (hor[0] - cr) * hz; cg += (hor[1] - cg) * hz; cb += (hor[2] - cb) * hz;
        R += (cr - R) * dens; G += (cg - G) * dens; B += (cb - B) * dens;
      }
      out[0] = R; out[1] = G; out[2] = B;
    });
    if (o.stars) {
      var rs = RNG(seed + 99), ns = K.byModel(q, o.stars * 0.3, o.stars * 0.7, o.stars) | 0;
      g.save(); g.globalCompositeOperation = 'lighter';
      for (var k = 0; k < ns; k++) {
        var sx = X + rs() * Wd, sy = Y + Math.pow(rs(), 1.5) * Hd * 0.75, sr = rs.range(0.6, 1.9), a = rs.range(0.2, 0.8) * (1 - (sy - Y) / Hd);
        g.fillStyle = 'rgba(220,226,255,' + a.toFixed(3) + ')'; g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
      }
      g.restore();
    }
  }
  // 远处的雨幕：斜向的柔和条纹（只在暴雨天的远景上）
  function rainVeil(g, q, x, y, w, h, a, seed, slant) {
    if (q.light < 2 || q.model < 1) return;
    var r = RNG(seed), n = K.byModel(q, 0, 10, 18), sl = slant === undefined ? 0.25 : slant;
    g.save(); rectP(g, x, y, w, h); g.clip();
    for (var i = 0; i < n; i++) {
      var cx = x + r() * w, ww = r.range(40, 160), aa = a * r.range(0.4, 1);
      K.poly(g, [cx, y, cx + ww, y, cx + ww + h * sl, y + h, cx + h * sl, y + h]);
      fillP(g, K.lin(g, 0, y, 0, y + h, [[0, 'rgba(200,210,222,0)'], [0.5, 'rgba(200,210,222,' + aa.toFixed(3) + ')'], [1, 'rgba(200,210,222,0)']]));
    }
    g.restore();
  }
  // 雾带
  function mistBand(g, q, y, h, color, a, seed) {
    haze(g, 0, y - h / 2, W, h / 2, color, 0, a);
    haze(g, 0, y, W, h / 2, color, a, 0);
    if (q.model >= 1) { var r = RNG(seed || 3); for (var i = 0; i < K.byModel(q, 0, 7, 12); i++) K.blob(g, r() * W, y + r.range(-0.3, 0.3) * h, r.range(120, 260), color, a * 0.5); }
  }

  /* ======================= 山与杉林 ======================= */
  // 山脊（填充到 bot）。o: base h amp seed freq color top(山顶色) step shape
  function mount(g, q, o) {
    var pts = ridge(-20, W + 20, o.step || K.byModel(q, 40, 24, 16), function (t) { return o.base - o.h * (o.shape ? o.shape(t) : 0.6 + 0.4 * Math.sin(t * PI * (o.waves || 1.3) + (o.ph || 0))); }, o.amp || 40, o.seed || 1, o.freq || 0.006);
    K.poly(g, pts.concat([W + 20, o.bot || H, -20, o.bot || H]));
    fillP(g, K.lin(g, 0, o.base - o.h, 0, o.bot || o.base + 60, [o.top || o.color, o.color]));
    return pts;
  }
  // 沿山脊的杉林剪影：一排排细长的尖顶（杉树的树冠是窄长的圆锥）
  function cedarRidge(g, q, pts, o) {
    var r = RNG(o.seed || 5), th = o.h || 40, step = (o.step || 9) * (q.model <= 0 ? 1.8 : q.model === 1 ? 1.25 : 1), rows = o.rows || 2;
    var x0 = o.x0 === undefined ? -20 : o.x0, x1 = o.x1 === undefined ? W + 20 : o.x1;
    g.beginPath();
    for (var row = 0; row < rows; row++) {
      var x = x0 + r() * step, dy = row * th * 0.45;
      g.moveTo(x0, yOn(pts, x0) + dy + th);
      while (x <= x1) {
        var b = yOn(pts, x) + dy + th * 0.15, hh = th * r.range(0.7, 1.25) * (0.7 + 0.5 * fbm(x * 0.01, row * 3.1, 2, o.seed || 5)), w = hh * r.range(0.2, 0.3);
        g.lineTo(x - w, b); g.lineTo(x - w * 0.18, b - hh * 0.9); g.lineTo(x, b - hh); g.lineTo(x + w * 0.18, b - hh * 0.9); g.lineTo(x + w, b);
        x += step * r.range(0.6, 1.2);
      }
      g.lineTo(x1, yOn(pts, x1) + dy + th); g.lineTo(x1, (o.bot || H)); g.lineTo(x0, (o.bot || H)); g.closePath();
    }
    fillP(g, o.color);
    if (o.lit && q.light >= 1) { // 受光侧的一点点亮边（湿叶反光）
      var rl = RNG((o.seed || 5) + 7), n = K.byModel(q, 0, 60, 140);
      g.beginPath();
      for (var i = 0; i < n; i++) { var lx = x0 + rl() * (x1 - x0), ly = yOn(pts, lx) + rl() * th * 0.8; g.moveTo(lx, ly); g.lineTo(lx - th * 0.08, ly + th * 0.3); }
      strokeP(g, o.lit, Math.max(1, th * 0.04));
    }
  }
  // 近景的杉树：笔直的红褐色树干、层层下垂的深绿枝叶
  function sugi(g, q, x, base, h, o) {
    o = o || {};
    var r = RNG(o.seed || 1), col = o.col || '#1b2b22', dk = K.shade(col, -0.45), lt = o.lit || K.mix(col, '#7a9a7a', 0.25);
    var tw = h * (o.tw || 0.035), crownTop = base - h, crownBot = base - h * (o.cb || 0.55), i;
    // 树干
    K.poly(g, [x - tw, base, x + tw, base, x + tw * 0.35, crownTop + h * 0.05, x - tw * 0.35, crownTop + h * 0.05]);
    paint(g, q, K.lin(g, x - tw, 0, x + tw, 0, [K.shade(o.bark || '#5a3a2a', 0.15), o.bark || '#5a3a2a', K.shade(o.bark || '#5a3a2a', -0.55)]), 'bark', 0.6, 40, 1, 3);
    // 枝叶层：每层是一个下垂的扇形团
    var tiers = K.byModel(q, 6, 10, 15), wmax = h * (o.wf || 0.17);
    for (i = 0; i < tiers; i++) {
      var t = i / (tiers - 1), ty = lerp(crownBot, crownTop + h * 0.03, t), hw = wmax * Math.pow(1 - t, 0.8) * r.range(0.75, 1.15) + h * 0.01, tht = (crownBot - crownTop) / tiers * 2.1;
      var side = (i % 2 ? 1 : -1) * r.range(0, 0.25) * hw;
      g.beginPath();
      g.moveTo(x + side - hw, ty + tht * 0.35);
      g.quadraticCurveTo(x + side - hw * 0.55, ty - tht * 0.4, x, ty - tht * 0.9);
      g.quadraticCurveTo(x + side + hw * 0.55, ty - tht * 0.4, x + side + hw, ty + tht * 0.35);
      if (q.model >= 1) { for (var k = 5; k >= 0; k--) { var u = k / 5; g.lineTo(x + side + lerp(-hw, hw, u), ty + tht * (0.15 + 0.22 * ((k % 2) ? 1 : 0))); } }
      else g.lineTo(x + side, ty + tht * 0.15);
      g.closePath();
      fillP(g, K.lin(g, x - hw, ty - tht, x + hw, ty + tht, [lt, col, dk]));
      if (q.light >= 2 && o.wet !== false) { g.beginPath(); g.moveTo(x + side - hw * 0.8, ty + tht * 0.2); g.quadraticCurveTo(x + side - hw * 0.5, ty - tht * 0.35, x - hw * 0.05, ty - tht * 0.8); strokeP(g, K.rgba(lt, 0.6), Math.max(1, h * 0.003)); }
    }
  }

  /* ======================= 红砖 ======================= */
  // 一面砖墙（可透视）：近边 x=xn（上 yn0，下 yn1），远边 x=xf（上 yf0，下 yf1）；nx 块 × ny 层。
  // 砖按真实透视缩小（远处更密）；每块砖略有色差；湿润由下往上变深，带水痕、白华、青苔。
  var BRICK = { c: '#8e3e2c', d: '#5e2418', l: '#b0583e', burnt: '#3e1c16', mortar: '#4a3c36' };
  function bricks(g, q, o) {
    var xn = o.xn, xf = o.xf, yn0 = o.yn0, yn1 = o.yn1, yf0 = o.yf0, yf1 = o.yf1, nx = o.nx, ny = o.ny;
    var rr = (yn1 - yn0) / (yf1 - yf0), r = RNG(o.seed || 7), i, j;
    var bc = o.col || BRICK.c, bd = o.dk || BRICK.d, bl = o.lt || BRICK.l, mort = o.mortar || BRICK.mortar;
    function T(u) { return Math.abs(rr - 1) < 1e-3 ? u : (1 - 1 / (1 + (rr - 1) * u)) / (1 - 1 / rr); }
    function P(u, v) { var t = T(u); return [lerp(xn, xf, t), lerp(lerp(yn0, yf0, t), lerp(yn1, yf1, t), v)]; }
    var outline = [xn, yn0, xf, yf0, xf, yf1, xn, yn1];
    K.poly(g, outline); fillP(g, mort);
    if (q.tex > 0) { K.poly(g, outline); grain(g, q, 'fine', 0.5, 48); }
    var wet = o.wet === undefined ? 0.6 : o.wet;
    var cols = [];
    for (j = 0; j < ny; j++) {
      var v0 = j / ny, v1 = (j + 1) / ny, off = (j % 2) * 0.5;
      g.beginPath();
      for (i = -1; i < nx + 1; i++) {
        var u0 = (i + off) / nx, u1 = (i + off + 1) / nx;
        if (u1 <= 0 || u0 >= 1) continue;
        u0 = Math.max(0, u0); u1 = Math.min(1, u1);
        var a = P(u0, v0), b = P(u1, v0), c = P(u1, v1), d = P(u0, v1);
        var hgt = d[1] - a[1], gap = Math.max(0.6, hgt * 0.09), gx = Math.max(0.6, gap * 1.1);
        var tone = r(), col;
        if (tone < 0.06) col = mixc(bd, BRICK.burnt, 0.6);
        else if (tone < 0.82) col = mixc(bd, bl, r() * 0.7 + 0.1);
        else col = mixc(bc, '#9a6a50', r() * 0.6);
        if (o.vary !== undefined) col = mixc(bc, col, o.vary);
        // 越往下越湿（颜色越深）
        col = mixc(col, '#2a120e', wet * Math.pow(v0, 1.6) * 0.55);
        g.save();
        K.poly(g, [a[0] + gx, a[1] + gap, b[0] - gx, b[1] + gap, c[0] - gx, c[1] - gap, d[0] + gx, d[1] - gap]);
        g.fillStyle = col; g.fill(); g.restore();
      }
    }
    void cols;
    g.save(); K.poly(g, outline); g.clip();
    if (q.tex > 0) { K.poly(g, outline); grain(g, q, 'noise', 0.35, 90); }
    // 湿润：底部压暗、顶部被雨打湿的斑块
    K.poly(g, outline); fillP(g, K.lin(g, 0, Math.min(yn0, yf0), 0, Math.max(yn1, yf1), [[0, 'rgba(20,10,8,' + (wet * 0.15) + ')'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(14,6,4,' + (wet * 0.45) + ')']]));
    if (q.model >= 1 && wet > 0) {
      // 竖向水痕
      var rs = RNG((o.seed || 7) + 3), ns = K.byModel(q, 0, 26, 52);
      for (i = 0; i < ns; i++) {
        var su = rs(), sv = rs() * 0.5, p0 = P(su, sv), p1 = P(su, Math.min(1, sv + rs.range(0.2, 0.7))), sw = (P(su, 1)[1] - P(su, 0)[1]) / ny * rs.range(0.5, 1.6);
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0] + rs.range(-2, 2), p1[1]);
        strokeP(g, 'rgba(20,8,6,' + (wet * rs.range(0.12, 0.3)).toFixed(3) + ')', sw);
      }
      // 白华（盐析）与青苔
      if (o.efflo !== false) for (i = 0; i < K.byModel(q, 0, 6, 12); i++) { var eu = rs(), ep = P(eu, rs.range(0.55, 0.95)), es = (P(eu, 1)[1] - P(eu, 0)[1]) * rs.range(0.03, 0.07); K.blob(g, ep[0], ep[1], es, '#d8d0c4', 0.08); }
      if (o.moss !== false) { g.beginPath(); for (i = 0; i <= 40; i++) { var mp = P(i / 40, 1 - 0.06 - rs() * 0.06 * (o.moss || 1)); if (i) g.lineTo(mp[0], mp[1]); else g.moveTo(mp[0], mp[1]); } var e1 = P(1, 1), e0 = P(0, 1); g.lineTo(e1[0], e1[1]); g.lineTo(e0[0], e0[1]); g.closePath(); fillP(g, 'rgba(40,64,34,0.45)'); }
    }
    if (o.light) { K.poly(g, outline); fillP(g, o.light); }
    g.restore();
    return { P: P, T: T };
  }
  // 砖墙的压顶（墙头的石条或瓦）
  function coping(g, q, x0, y0, x1, y1, th, o) {
    o = o || {};
    K.poly(g, [x0, y0 - th, x1, y1 - th * (o.k1 || 1), x1, y1, x0, y0]);
    paint(g, q, K.lin(g, 0, Math.min(y0, y1) - th, 0, Math.max(y0, y1), [o.top || '#7a7670', o.col || '#4a4744']), 'rock', 0.4, 48);
    g.beginPath(); g.moveTo(x0, y0 - th); g.lineTo(x1, y1 - th * (o.k1 || 1)); strokeP(g, 'rgba(220,226,232,0.25)', 2);
    if (q.light >= 1) { g.beginPath(); g.moveTo(x0, y0 + 2); g.lineTo(x1, y1 + 2); strokeP(g, 'rgba(0,0,0,0.4)', 4); }
  }

  /* ======================= 地面 / 水 ======================= */
  // 水洼：倒影色（天空偏亮），q.light≥1 才有涟漪与灯的倒影
  function puddle(g, q, cx, cy, rx, ry, o) {
    o = o || {};
    var r = RNG(o.seed || (cx | 0)), pts = [], n = K.byModel(q, 9, 14, 18), i;
    for (i = 0; i < n; i++) { var a = i / n * TAU, k = r.range(0.6, 1.2) * (0.8 + 0.4 * Math.abs(Math.cos(a * 2 + r()))); pts.push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k * r.range(0.7, 1.1)); }
    g.save();
    if (q.light >= 1) { g.save(); g.translate(cx, cy); g.scale(1.08, 1.25); g.translate(-cx, -cy); smoothPath(g, pts, true); fillP(g, 'rgba(0,0,0,0.18)'); g.restore(); }
    smoothPath(g, pts, true); fillP(g, K.lin(g, 0, cy - ry, 0, cy + ry, [o.far || 'rgba(150,160,172,0.55)', o.near || 'rgba(60,66,76,0.55)']));
    smoothPath(g, pts, true); g.clip();
    if (q.light >= 1) {
      if (o.refl) for (i = 0; i < o.refl.length; i++) { var R = o.refl[i]; g.save(); g.globalCompositeOperation = 'lighter'; g.translate(R[0], cy); g.scale(0.6, 2.6); K.blob(g, 0, 0, R[2], R[3], R[4] === undefined ? 0.5 : R[4]); g.restore(); }
      if (q.model >= 1 && o.ripples !== false) {
        g.beginPath();
        for (i = 0; i < K.byModel(q, 0, 3, 5) * Math.max(1, rx / 160); i++) { var px = cx + r.range(-0.8, 0.8) * rx, py = cy + r.range(-0.6, 0.6) * ry, pr = r.range(6, 22) * (ry / 40 + 0.4); g.moveTo(px + pr, py); ellArc(g, px, py, pr, pr * 0.3, 0, 0, TAU); }
        strokeP(g, o.rip || 'rgba(200,210,224,0.16)', 1.2);
      }
    }
    g.restore();
    if (q.light >= 1) { g.save(); smoothPath(g, pts, true); g.clip(); g.beginPath(); smoothPath(g, pts, true); strokeP(g, o.edge || 'rgba(170,184,200,0.14)', Math.max(2, ry * 0.1)); g.restore(); }
  }
  // 浑浊的河（涨水）或清澈的河。o: mode 'flood'|'clear'|'night'，flow 方向（1 向右）
  function riverField(g, q, x, y, w, h, o) {
    o = o || {};
    var mode = o.mode || 'flood', seed = o.seed || 9;
    var far, near, foam, hl;
    if (mode === 'clear') { far = C('#9cc4d8'); near = C('#2a5a62'); foam = C('#f4f8fa'); hl = C('#ffffff'); }
    else if (mode === 'night') { far = C('#2a2a52'); near = C('#0c0c22'); foam = C('#5a5a8a'); hl = C('#ffb060'); }
    else { far = C(o.far || '#625e50'); near = C(o.near || '#3a3224'); foam = C('#aaa596'); hl = C('#d0d4d8'); }
    if (q.model <= 0) {
      rectP(g, x, y, w, h); fillP(g, K.lin(g, 0, y, 0, y + h, [K.css(far[0], far[1], far[2]), K.css(near[0], near[1], near[2])]));
      return;
    }
    var asp = w / h, oct = K.byModel(q, 2, 3, 4), r = fres(q, 0.22), fk = o.foam === undefined ? 1 : o.foam;
    field(g, x, y, w, h, w * r, h * r, function (u, v, out) {
      var t = Math.pow(v, 0.8);
      var R = far[0] + (near[0] - far[0]) * t, G = far[1] + (near[1] - far[1]) * t, B = far[2] + (near[2] - far[2]) * t;
      var sx = 1 / (0.15 + v * 0.85);   // 远处的波纹更扁更密
      var n = fbm(u * asp * 6 * sx * 0.4, v * 22 * sx * 0.25, oct, seed), n2 = fbm(u * asp * 14 * sx * 0.3 + 5, v * 60 * sx * 0.2, 2, seed + 4);
      var s = (n - 0.5) * 0.5 + (n2 - 0.5) * 0.35;
      R *= 1 + s; G *= 1 + s; B *= 1 + s * 0.9;
      if (mode !== 'night') {
        var f = sstep(0.62, 0.78, n2 * 0.6 + n * 0.5) * fk * (mode === 'clear' ? 0.25 : 0.55);
        R += (foam[0] - R) * f; G += (foam[1] - G) * f; B += (foam[2] - B) * f;
      }
      if (mode === 'clear') { var sp = sstep(0.7, 0.85, n2) * (1 - v) * 0.6; R += (hl[0] - R) * sp; G += (hl[1] - G) * sp; B += (hl[2] - B) * sp; }
      out[0] = R; out[1] = G; out[2] = B;
    });
    if (q.light >= 1 && o.streaks !== false) { // 水流的横向亮线
      var rs = RNG(seed + 1); g.save(); rectP(g, x, y, w, h); g.clip(); g.beginPath();
      for (var i = 0; i < K.byModel(q, 0, 40, 90); i++) { var yy = y + Math.pow(rs(), 1.3) * h, xx = x + rs() * w, ll = rs.range(30, 140) * (0.3 + (yy - y) / h); g.moveTo(xx, yy); g.lineTo(xx + ll, yy + rs.range(-1, 1)); }
      strokeP(g, mode === 'night' ? 'rgba(255,190,110,0.12)' : mode === 'clear' ? 'rgba(255,255,255,0.3)' : 'rgba(210,214,206,0.22)', 1.6);
      g.restore();
    }
  }
  // 湿地面上的纹理与积水反光（在当前路径内）
  function wetSheen(g, q, pts, y0, y1, col, a) {
    if (q.light < 1) return;
    K.poly(g, pts); fillP(g, K.lin(g, 0, y0, 0, y1, [[0, K.rgba(col, a)], [0.6, K.rgba(col, a * 0.25)], [1, K.rgba(col, 0)]]));
  }

  /* ======================= 灯与小物 ======================= */
  // 灯泡周围的湿气光晕
  function bulbGlow(g, q, x, y, r, col, a) {
    if (q.light <= 0) { K.ellipse(g, x, y, r * 0.06, r * 0.06); fillP(g, '#fff4d8'); return; }
    K.glow(g, x, y, r, col, a);
    if (q.light >= 2) { K.glow(g, x, y, r * 0.3, '#fff8e8', Math.min(1, a * 1.4)); K.glow(g, x, y, r * 2.2, col, a * 0.25); }
  }
  // 提灯（盂兰盆的纸灯笼）：o = { col, lit, w(宽), h(高), mark }
  function chochin(g, q, x, y, w, h, o) {
    o = o || {};
    var col = o.col || '#f4a040', i;
    if (o.lit !== false && q.light >= 1) K.glow(g, x, y, w * 2.4, '#ffa040', 0.42);
    // 上下的黑漆口
    rectP(g, x - w * 0.28, y - h * 0.56, w * 0.56, h * 0.1); fillP(g, '#1a1210');
    rectP(g, x - w * 0.28, y + h * 0.46, w * 0.56, h * 0.1); fillP(g, '#1a1210');
    K.ellipse(g, x, y, w / 2, h / 2);
    fillP(g, K.rad(g, x - w * 0.12, y - h * 0.1, 0, w * 0.7, [[0, '#fff6d8'], [0.45, col], [1, K.shade(col, -0.45)]]));
    if (q.model >= 1) {
      g.save(); K.ellipse(g, x, y, w / 2, h / 2); g.clip();
      g.beginPath(); for (i = -3; i <= 3; i++) { var yy = y + i * h / 8; var hw = w / 2 * Math.sqrt(Math.max(0, 1 - Math.pow((yy - y) / (h / 2), 2))); g.moveTo(x - hw, yy); g.lineTo(x + hw, yy); }
      strokeP(g, 'rgba(120,50,10,0.35)', Math.max(0.8, h * 0.015));
      if (o.mark) { K.ellipse(g, x, y, w * 0.17, w * 0.17); fillP(g, o.mark); }
      g.restore();
    }
    if (o.string !== false) { g.beginPath(); g.moveTo(x, y - h * 0.56); g.lineTo(x, y - h * 0.56 - (o.sl || h * 0.25)); strokeP(g, '#1a1210', Math.max(1, w * 0.04)); }
  }
  // 一串灯笼（悬链线）
  function lanternString(g, q, x0, y0, x1, y1, sag, n, o) {
    o = o || {};
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1); strokeP(g, o.wire || '#140c0a', 2);
    var cols = o.cols || ['#f4a040', '#f06a3a', '#f8c060'];
    for (var i = 0; i < n; i++) {
      var t = (i + 0.5) / n, mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag * 2;
      var px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
      var s = o.size ? o.size(t) : (o.s || 1);
      chochin(g, q, px, py + 26 * s, 26 * s, 34 * s, { col: cols[i % cols.length], sl: 8 * s, mark: o.mark });
    }
  }
  // 灯笼流（河上漂的纸灯）
  function toro(g, q, x, y, s, o) {
    o = o || {};
    if (q.light >= 1) { K.glow(g, x, y - 10 * s, 70 * s, '#ffa040', 0.35); g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y + 30 * s); g.scale(0.35, 1.6); K.blob(g, 0, 0, 50 * s, '#ff9a40', 0.35); g.restore(); }
    K.poly(g, [x - 22 * s, y, x + 22 * s, y, x + 26 * s, y + 6 * s, x - 26 * s, y + 6 * s]); fillP(g, '#2a1a10');
    K.poly(g, [x - 18 * s, y - 30 * s, x + 14 * s, y - 32 * s, x + 18 * s, y, x - 18 * s, y]);
    fillP(g, K.lin(g, x - 18 * s, 0, x + 18 * s, 0, ['#ffe8b0', '#ffb860', '#e07a30']));
    K.poly(g, [x + 14 * s, y - 32 * s, x + 22 * s, y - 28 * s, x + 22 * s, y, x + 18 * s, y]); fillP(g, '#c86a28');
    if (q.model >= 1 && o.mark) { rectP(g, x - 3 * s, y - 26 * s, 6 * s, 20 * s); fillP(g, 'rgba(60,20,10,0.45)'); }
  }
  // 送火 / 篝火
  function bonfire(g, q, x, y, s, seed) {
    var r = RNG(seed || 3), i;
    if (q.light >= 1) { K.glow(g, x, y - 40 * s, 260 * s, '#ff7a20', 0.4); K.pool(g, x, y + 4 * s, 200 * s, 40 * s, '#ff8a30', 0.25); }
    g.beginPath(); for (i = 0; i < 5; i++) { var a = -PI / 2 + (i - 2) * 0.5; g.moveTo(x - Math.cos(a) * 40 * s, y + 6 * s); g.lineTo(x + Math.cos(a) * 10 * s, y - 30 * s); } strokeP(g, '#2a1a10', 7 * s);
    for (i = 0; i < 3; i++) {
      var fh = (70 - i * 18) * s, fw = (30 - i * 6) * s, fx = x + (i - 1) * 8 * s;
      g.beginPath(); g.moveTo(fx - fw, y); g.quadraticCurveTo(fx - fw * 0.8, y - fh * 0.5, fx + r.range(-6, 6) * s, y - fh); g.quadraticCurveTo(fx + fw * 0.7, y - fh * 0.45, fx + fw, y); g.closePath();
      fillP(g, i === 0 ? '#e0501a' : i === 1 ? '#ffa030' : '#fff0b0');
    }
    if (q.model >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; for (i = 0; i < K.byModel(q, 0, 10, 20); i++) { K.ellipse(g, x + r.range(-60, 60) * s, y - r.range(60, 220) * s, 2 * s, 2 * s); fillP(g, 'rgba(255,190,90,' + r.range(0.3, 0.8).toFixed(2) + ')'); } g.restore(); }
  }
  // 盆舞的人影（浴衣、举手）
  function dancer(g, x, base, s, pose, col) {
    var arm = pose % 3;
    g.beginPath();
    g.arc(x, base - 150 * s, 13 * s, 0, TAU);
    g.moveTo(x - 16 * s, base - 132 * s); g.quadraticCurveTo(x - 24 * s, base - 70 * s, x - 22 * s, base); g.lineTo(x + 22 * s, base); g.quadraticCurveTo(x + 24 * s, base - 70 * s, x + 16 * s, base - 132 * s); g.closePath();
    fillP(g, col || '#0a0814');
    g.beginPath();
    if (arm === 0) { g.moveTo(x - 14 * s, base - 124 * s); g.quadraticCurveTo(x - 40 * s, base - 150 * s, x - 34 * s, base - 186 * s); g.moveTo(x + 14 * s, base - 124 * s); g.quadraticCurveTo(x + 36 * s, base - 110 * s, x + 44 * s, base - 128 * s); }
    else if (arm === 1) { g.moveTo(x - 14 * s, base - 124 * s); g.quadraticCurveTo(x - 38 * s, base - 116 * s, x - 46 * s, base - 132 * s); g.moveTo(x + 14 * s, base - 124 * s); g.quadraticCurveTo(x + 40 * s, base - 150 * s, x + 32 * s, base - 188 * s); }
    else { g.moveTo(x - 14 * s, base - 124 * s); g.quadraticCurveTo(x - 34 * s, base - 160 * s, x - 18 * s, base - 182 * s); g.moveTo(x + 14 * s, base - 124 * s); g.quadraticCurveTo(x + 34 * s, base - 160 * s, x + 18 * s, base - 182 * s); }
    strokeP(g, col || '#0a0814', 8 * s);
    // 袖子（浴衣的大袖）
    K.poly(g, [x - 16 * s, base - 128 * s, x - 30 * s, base - 100 * s, x - 14 * s, base - 96 * s]); fillP(g, col || '#0a0814');
    K.poly(g, [x + 16 * s, base - 128 * s, x + 30 * s, base - 100 * s, x + 14 * s, base - 96 * s]); fillP(g, col || '#0a0814');
  }
  // 石灯笼
  function stoneLantern(g, q, x, base, s, lit, dim) {
    var st = '#6a6660', dk = '#3e3c38', lt = '#9a958c';
    if (dim) { st = mixc(st, '#101418', dim); dk = mixc(dk, '#080a0c', dim); lt = mixc(lt, '#2a3036', dim); }
    function blk(x0, y0, x1, y1) { rectP(g, x0, y0, x1 - x0, y1 - y0); paint(g, q, K.lin(g, x0, 0, x1, 0, [lt, st, dk]), 'rock', 0.5, 40); }
    blk(x - 60 * s, base - 30 * s, x + 60 * s, base);                     // 基础
    K.poly(g, [x - 50 * s, base - 30 * s, x + 50 * s, base - 30 * s, x + 30 * s, base - 54 * s, x - 30 * s, base - 54 * s]); paint(g, q, K.lin(g, x - 50 * s, 0, x + 50 * s, 0, [lt, st, dk]), 'rock', 0.5, 40);
    blk(x - 16 * s, base - 200 * s, x + 16 * s, base - 54 * s);            // 竿
    K.poly(g, [x - 46 * s, base - 200 * s, x + 46 * s, base - 200 * s, x + 30 * s, base - 222 * s, x - 30 * s, base - 222 * s]); paint(g, q, K.lin(g, x - 46 * s, 0, x + 46 * s, 0, [lt, st, dk]), 'rock', 0.5, 40);
    blk(x - 32 * s, base - 300 * s, x + 32 * s, base - 222 * s);           // 火袋
    rectP(g, x - 18 * s, base - 288 * s, 36 * s, 50 * s); fillP(g, lit ? K.lin(g, 0, base - 288 * s, 0, base - 238 * s, ['#fff0c0', '#ffa848']) : '#141210');
    if (lit && q.light >= 1) K.glow(g, x, base - 262 * s, 150 * s, '#ffb050', 0.5);
    // 笠（反翘的屋顶）
    g.beginPath(); g.moveTo(x - 80 * s, base - 300 * s); g.quadraticCurveTo(x - 30 * s, base - 316 * s, x - 18 * s, base - 350 * s); g.lineTo(x + 18 * s, base - 350 * s); g.quadraticCurveTo(x + 30 * s, base - 316 * s, x + 80 * s, base - 300 * s); g.lineTo(x + 72 * s, base - 296 * s); g.lineTo(x - 72 * s, base - 296 * s); g.closePath();
    paint(g, q, K.lin(g, x - 80 * s, 0, x + 80 * s, 0, [lt, st, dk]), 'rock', 0.5, 40);
    K.ellipse(g, x, base - 362 * s, 14 * s, 16 * s); fillP(g, st); K.ellipse(g, x, base - 380 * s, 6 * s, 9 * s); fillP(g, st);
    if (q.model >= 1) { g.beginPath(); g.moveTo(x - 72 * s, base - 300 * s); g.quadraticCurveTo(x - 28 * s, base - 312 * s, x - 18 * s, base - 346 * s); strokeP(g, 'rgba(60,90,50,0.6)', 5 * s); } // 青苔
  }

  // 水面倒影：把 yAxis 上方 h 高的已绘内容翻转画到下方（画布自身的 drawImage，不读像素）
  function mirror(g, q, yAxis, h, alpha, x, w, wob) {
    if (q.light < 1 || !g.canvas) return false;
    var k = g.canvas.width / W; x = x || 0; w = w || W;
    g.save(); g.globalAlpha *= alpha === undefined ? 1 : alpha;
    g.translate(0, 2 * yAxis); g.scale(1, -1);
    try {
      if (q.light >= 2 && wob !== 0) { // 分条错开一点，水面的摇晃
        var st = 8, n = Math.ceil(h / st), amp = wob === undefined ? 3 : wob;
        for (var i = 0; i < n; i++) { var y0 = yAxis - (i + 1) * st, dx = Math.sin(i * 1.7) * amp * (0.4 + i / n); g.drawImage(g.canvas, x * k, y0 * k, w * k, st * k, x + dx, y0, w, st + 0.5); }
      } else g.drawImage(g.canvas, x * k, (yAxis - h) * k, w * k, h * k, x, yAxis - h, w, h);
    } catch (e) { g.restore(); return false; }
    g.restore();
    return true;
  }
  // 统一后处理
  function finish(g, q, o) {
    o = o || {};
    if (q.light >= 1) K.vignette(g, W, H, o.vig === undefined ? 0.35 : o.vig, o.inner || 0.42);
    if (o.tint) { g.fillStyle = o.tint; g.fillRect(0, 0, W, H); }
  }

  /* =================================================================
   * 标题 title：台风夜的不归谷监狱。左边是向远处延伸的湿红砖外墙、墙上的灯、看守塔与中央看守所的穹顶；
   * 右前景是正门的砖门柱，柱顶的铸铁门灯上停着一只张嘴啼叫的杜鹃（口中一点红），背后是月光漏出的云隙；
   * 左下角是被雨打湿的杜鹃花丛。中间一列留给标题与菜单（较暗、较简单）。
   * ================================================================= */
  function wallLamp(g, q, x, y, s, lit) {
    g.beginPath(); g.moveTo(x, y + 30 * s); g.lineTo(x, y + 6 * s); g.quadraticCurveTo(x, y - 14 * s, x + 26 * s, y - 14 * s); strokeP(g, '#121214', 4 * s);
    var hx = x + 30 * s, hy = y - 10 * s;
    g.beginPath(); g.moveTo(hx - 20 * s, hy + 12 * s); g.quadraticCurveTo(hx - 14 * s, hy - 4 * s, hx, hy - 5 * s); g.quadraticCurveTo(hx + 14 * s, hy - 4 * s, hx + 20 * s, hy + 12 * s); g.closePath(); fillP(g, '#1e2a26');
    K.ellipse(g, hx, hy + 13 * s, 8 * s, 4 * s); fillP(g, lit ? '#fff2d0' : '#3a3a36');
    return [hx, hy + 14 * s];
  }
  function cuckoo(g, q, x, y, s, o) {
    o = o || {};
    g.save(); g.translate(x, y); g.scale(s * (o.flip ? -1 : 1), s);
    var body = '#07080c', i;
    // 尾巴：长而分级，尾羽末端有白斑
    g.beginPath(); g.moveTo(40, -8); g.lineTo(146, 20); g.quadraticCurveTo(156, 26, 150, 34); g.lineTo(42, 8); g.closePath(); fillP(g, body);
    // 身体（近乎水平，胸微挺）
    g.beginPath(); g.moveTo(-42, -30); g.quadraticCurveTo(-6, -38, 28, -22); g.quadraticCurveTo(46, -12, 52, -2); g.lineTo(44, 10);
    g.quadraticCurveTo(12, 22, -18, 18); g.quadraticCurveTo(-46, 12, -52, -10); g.closePath(); fillP(g, body);
    // 头与张开的短喙（口中一点红）
    K.ellipse(g, -52, -26, 16, 14); fillP(g, body);
    g.beginPath(); g.moveTo(-62, -33); g.quadraticCurveTo(-78, -38, -92, -36); g.lineTo(-64, -26); g.closePath(); fillP(g, body);
    g.beginPath(); g.moveTo(-64, -22); g.lineTo(-88, -20); g.lineTo(-62, -15); g.closePath(); fillP(g, body);
    g.beginPath(); g.moveTo(-64, -27); g.lineTo(-88, -33); g.lineTo(-86, -22); g.lineTo(-64, -22); g.closePath(); fillP(g, '#d81e2c');
    if (q.light >= 1) K.glow(g, -76, -27, 22, '#ff2030', 0.35);
    // 折起的翅（尖端越过尾根）
    g.beginPath(); g.moveTo(-30, -30); g.quadraticCurveTo(20, -34, 64, -6); g.quadraticCurveTo(20, -10, -20, -12); g.closePath(); fillP(g, '#0c0e13');
    // 脚：抓在灯顶上
    g.beginPath(); g.moveTo(-8, 16); g.lineTo(-11, 32); g.moveTo(6, 16); g.lineTo(8, 32); strokeP(g, body, 3.5);
    if (q.light >= 1) {
      // 背后的月光勾出上缘；下方门灯的暖光照亮胸腹
      g.beginPath(); g.moveTo(-92, -36); g.quadraticCurveTo(-78, -38, -64, -36); g.quadraticCurveTo(-56, -42, -42, -34); g.quadraticCurveTo(-6, -40, 28, -24); g.quadraticCurveTo(48, -14, 64, -6); g.moveTo(52, -6); g.lineTo(146, 20);
      strokeP(g, 'rgba(176,192,216,0.8)', 2);
      g.beginPath(); g.moveTo(-60, -14); g.quadraticCurveTo(-48, 10, -18, 18); g.quadraticCurveTo(14, 22, 44, 10); strokeP(g, 'rgba(255,170,90,0.6)', 3);
      if (q.model >= 2) { g.beginPath(); for (i = 0; i < 7; i++) { g.moveTo(-44 + i * 10, 6 + i); g.lineTo(-40 + i * 10, 16); } strokeP(g, 'rgba(255,180,110,0.3)', 1.4); }
    }
    if (q.model >= 1) { for (i = 0; i < 5; i++) { K.ellipse(g, 70 + i * 17, 10 + i * 4.6, 2.6, 1.6, 0.26); fillP(g, 'rgba(210,214,222,0.75)'); } }
    K.ellipse(g, -55, -29, 2.8, 2.8); fillP(g, '#e8b040'); K.ellipse(g, -55, -29, 1.3, 1.3); fillP(g, '#120c08');
    g.restore();
  }
  function azalea(g, q, x0, y0, x1, y1, seed, o) {
    o = o || {};
    var r = RNG(seed), i, n = K.byModel(q, 60, 150, 280), w = x1 - x0, h = y1 - y0;
    var leafD = o.leafD || '#0a1410', leafL = o.leafL || '#24402c', fl = o.fl || '#c4183a', flL = o.flL || '#ff6a7a';
    // 底部的暗团
    smoothPath(g, [x0, y1 + 40, x0, y0 + h * 0.4, x0 + w * 0.2, y0 + h * 0.1, x0 + w * 0.5, y0, x0 + w * 0.8, y0 + h * 0.15, x1, y0 + h * 0.5, x1, y1 + 40], true); fillP(g, leafD);
    for (i = 0; i < n; i++) {
      var px = x0 + r() * w, py = y0 + h * 0.05 + Math.pow(r(), 0.8) * h, a = r.range(-PI, PI), L = r.range(10, 22);
      var edge = Math.min(1, Math.abs(px - (x0 + w / 2)) / (w / 2));
      if (py < y0 + h * (0.05 + 0.5 * edge * edge)) continue;
      K.ellipse(g, px, py, L, L * 0.42, a); fillP(g, mixc(leafD, leafL, r() * 0.8));
    }
    var nf = K.byModel(q, 10, 22, 36);
    for (i = 0; i < nf; i++) {
      var fx = x0 + w * r.range(0.05, 0.95), fy = y0 + h * r.range(0.12, 0.7), fr = r.range(14, 24);
      var ed = Math.min(1, Math.abs(fx - (x0 + w / 2)) / (w / 2)); if (fy < y0 + h * (0.12 + 0.45 * ed * ed)) continue;
      for (var k = 0; k < 5; k++) { var pa = k / 5 * TAU + r() * 0.4, pr = fr * 0.55; K.ellipse(g, fx + Math.cos(pa) * pr * 0.7, fy + Math.sin(pa) * pr * 0.6, pr * 0.62, pr * 0.46, pa); fillP(g, k === 1 ? mixc(fl, flL, 0.35) : fl); }
      K.ellipse(g, fx, fy, fr * 0.2, fr * 0.2); fillP(g, mixc(fl, '#3a0410', 0.5));
      if (q.light >= 1) { K.ellipse(g, fx - fr * 0.25, fy - fr * 0.3, fr * 0.22, fr * 0.12, -0.5); fillP(g, 'rgba(255,220,230,0.45)'); }
      if (q.light >= 2 && r() < 0.5) { K.ellipse(g, fx + fr * 0.3, fy + fr * 0.5, 2.4, 3.2); fillP(g, 'rgba(230,240,255,0.8)'); }
    }
  }
  function drawTitle(g, q) {
    var i, r;
    skyField(g, q, { h: 760, top: '#04060c', hor: '#1b212d', cd: '#06080e', cm: '#121824', cl: '#3e4856', glow: '#a4b0c2', gx: 0.79, gy: 0.22, gw: 0.15, gs: 0.9, cover: 0.72, slant: 0.7, seed: 21, lx: -0.06, ly: -0.1 });
    // 云隙里的月
    if (q.light >= 1) K.glow(g, 1520, 170, 260, '#c8d4e8', 0.35);
    K.ellipse(g, 1520, 170, 34, 34); fillP(g, 'rgba(226,232,240,0.85)');
    r = RNG(31);
    for (i = 0; i < K.byModel(q, 1, 2, 3); i++) K.blob(g, 1560 + r.range(-20, 60), 200 + r.range(-10, 30), r.range(30, 60), '#0c1018', 0.55);
    rainVeil(g, q, 0, 120, W, 600, 0.06, 5, 0.35);
    // 远山与杉林
    var far = mount(g, q, { base: 646, h: 150, amp: 30, seed: 3, color: '#0a0d14', top: '#121826', waves: 1.6, ph: 0.4 });
    cedarRidge(g, q, far, { h: 34, color: '#070a10', seed: 4, rows: 2 });
    mistBand(g, q, 640, 110, '#2a3344', 0.4, 7);
    // 地面（湿柏油）
    rectP(g, 0, 630, W, 450); fillP(g, K.lin(g, 0, 630, 0, H, ['#151a22', '#0d1016', '#0a0c10']));
    if (q.tex > 0) { rectP(g, 0, 640, W, 440); grain(g, q, 'fine', 0.4, 48, 1, 0.6); }
    // ------- 墙后：中央看守所的穹顶、舍房的屋脊 -------
    var dx = 520;
    rectP(g, 150, 520, 760, 60); fillP(g, '#0e1016');
    K.poly(g, [150, 520, 300, 498, 760, 498, 910, 520]); fillP(g, '#151820');           // 舍房的屋脊
    K.poly(g, [dx - 130, 600, dx - 130, 440, dx - 46, 424, dx + 46, 424, dx + 130, 440, dx + 130, 600]);
    fillP(g, K.lin(g, dx - 130, 0, dx + 130, 0, ['#3a1a16', '#4a221a', '#2a1210', '#1a0c0a']));
    if (q.model >= 1) { // 鼓座的拱窗
      for (i = 0; i < 3; i++) { var wx = dx - 88 + i * 88, wy = 470; g.beginPath(); g.moveTo(wx - 16, wy + 50); g.lineTo(wx - 16, wy + 12); g.arc(wx, wy + 12, 16, PI, 0); g.lineTo(wx + 16, wy + 50); g.closePath(); fillP(g, i === 1 ? K.lin(g, 0, wy, 0, wy + 50, ['#ffcf88', '#d07a38']) : '#0a0a0e'); }
      if (q.light >= 1) K.glow(g, dx, 490, 70, '#ffb060', 0.4);
    }
    // 穹顶（肋拱）
    g.beginPath(); g.moveTo(dx - 138, 442); g.bezierCurveTo(dx - 130, 360, dx - 60, 330, dx, 326); g.bezierCurveTo(dx + 60, 330, dx + 130, 360, dx + 138, 442); g.closePath();
    fillP(g, K.lin(g, dx - 140, 330, dx + 140, 440, ['#3a4a4c', '#22302f', '#101616']));
    if (q.model >= 1) { g.beginPath(); for (i = -2; i <= 2; i++) { g.moveTo(dx + i * 54, 440); g.quadraticCurveTo(dx + i * 40, 360, dx + i * 6, 328); } strokeP(g, 'rgba(150,180,190,0.28)', 2); }
    rectP(g, dx - 18, 290, 36, 38); fillP(g, '#141a1c'); K.poly(g, [dx - 26, 292, dx + 26, 292, dx, 268]); fillP(g, '#1e2628');
    rectP(g, dx - 10, 298, 20, 22); fillP(g, '#ff4a3a');
    bulbGlow(g, q, dx, 309, 110, '#ff4030', 0.45);
    // ------- 外墙（向右远处延伸） -------
    var wall = bricks(g, q, { xn: -10, yn0: 330, yn1: 902, xf: 1000, yf0: 576, yf1: 664, nx: 70, ny: 36, seed: 11, wet: 0.8, col: '#4a2219', dk: '#28110c', lt: '#5e2c1e', mortar: '#1a1412', moss: 0.5, light: K.lin(g, 0, 330, 0, 900, ['rgba(60,70,90,0.18)', 'rgba(0,0,0,0.45)']) });
    coping(g, q, -10, 330, 1000, 576, 18, { k1: 0.25, top: '#3a3c40', col: '#1c1e22' });
    // 看守塔
    var tx = 250, tb = yOn([-10, 330, 1000, 576], tx);
    rectP(g, tx - 64, 200, 128, tb - 200 + 6); paint(g, q, K.lin(g, tx - 64, 0, tx + 64, 0, ['#5a2a20', '#40201a', '#22100c']), 'noise', 0.4, 64);
    rectP(g, tx - 40, 236, 80, 52); fillP(g, '#0c0e12'); g.beginPath(); for (i = 1; i < 4; i++) { g.moveTo(tx - 40 + i * 20, 236); g.lineTo(tx - 40 + i * 20, 288); } strokeP(g, '#2a2a2e', 3);
    K.poly(g, [tx - 92, 206, tx + 92, 206, tx + 40, 158, tx - 40, 158]); fillP(g, K.lin(g, 0, 158, 0, 206, ['#2a2e34', '#141618']));
    // 墙上的灯：暖光打在湿砖上
    var lamps = [0.1, 0.32, 0.58];
    for (i = 0; i < lamps.length; i++) {
      var p = wall.P(lamps[i], 0.18), sc = (wall.P(lamps[i], 1)[1] - wall.P(lamps[i], 0)[1]) / 572;
      if (q.light >= 1) { g.save(); K.poly(g, [-10, 330, 1000, 576, 1000, 664, -10, 902]); g.clip(); g.globalCompositeOperation = 'lighter'; g.translate(p[0] + 30 * sc, p[1]); g.scale(1, 2.2); K.blob(g, 0, 0, 170 * sc, '#ffa850', 0.32); g.restore(); }
      var hp = wallLamp(g, q, p[0], p[1], sc * 1.8, true);
      bulbGlow(g, q, hp[0], hp[1], 120 * sc * 1.8, '#ffc070', 0.5);
    }
    // 墙脚的积水线与反光
    if (q.light >= 1) { g.beginPath(); g.moveTo(-10, 904); g.lineTo(1000, 666); strokeP(g, 'rgba(255,170,90,0.18)', 6); }
    // ------- 右：铁栅门与门柱 -------
    var gx0 = 1060, gx1 = 1500, gtop = 470, gbot = 1010;
    rectP(g, gx0, 560, gx1 - gx0, 60); fillP(g, '#0a0c10');
    if (q.model >= 1) { for (i = 0; i < 5; i++) { rectP(g, 1110 + i * 70, 572 + (i % 2) * 6, 22, 14); fillP(g, i === 2 ? '#ffc070' : '#8a6a40'); } if (q.light >= 1) K.glow(g, 1265, 584, 140, '#ffb060', 0.2); }
    g.beginPath();
    for (var bx = gx0; bx <= gx1; bx += 34) { g.moveTo(bx, gbot); g.lineTo(bx, gtop + 26); }
    strokeP(g, '#0a0b0e', 8);
    g.beginPath(); g.moveTo(gx0, 530); g.lineTo(gx1, 530); g.moveTo(gx0, 560); g.lineTo(gx1, 560); g.moveTo(gx0, 950); g.lineTo(gx1, 950); strokeP(g, '#0a0b0e', 10);
    g.beginPath(); for (bx = gx0; bx <= gx1; bx += 34) { g.moveTo(bx - 7, gtop + 28); g.lineTo(bx, gtop); g.lineTo(bx + 7, gtop + 28); } fillP(g, '#0a0b0e');
    if (q.model >= 1) { g.beginPath(); for (bx = gx0 + 17; bx < gx1; bx += 34) { g.moveTo(bx + 10, 545); g.arc(bx, 545, 10, 0, TAU); } strokeP(g, '#0a0b0e', 4); }
    if (q.light >= 1) { g.beginPath(); for (bx = gx0; bx <= gx1; bx += 34) { g.moveTo(bx - 3, gtop + 30); g.lineTo(bx - 3, gbot - 40); } strokeP(g, 'rgba(150,170,200,0.22)', 1.6); }
    // 门柱
    var px0 = 1500, px1 = 1708;
    bricks(g, q, { xn: px0, yn0: 400, yn1: 1090, xf: px1, yf0: 400, yf1: 1090, nx: 4, ny: 26, seed: 19, wet: 0.9, col: '#4e2018', dk: '#2a120c', lt: '#6a3020', mortar: '#1a1210', efflo: false });
    if (q.light >= 1) {
      rectP(g, px0, 400, px1 - px0, 690); fillP(g, K.lin(g, px0, 0, px1, 0, ['rgba(140,160,190,0.12)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']));
      rectP(g, px0, 400, px1 - px0, 260); fillP(g, K.lin(g, 0, 400, 0, 660, ['rgba(255,170,90,0.16)', 'rgba(255,170,90,0)']));
    }
    // 柱帽
    K.poly(g, [px0 - 24, 400, px1 + 24, 400, px1 + 24, 374, px0 - 24, 374]); paint(g, q, K.lin(g, 0, 374, 0, 400, ['#5a5a5c', '#2a2a2e']), 'rock', 0.4, 48);
    K.poly(g, [px0 - 10, 374, px1 + 10, 374, px1 - 10, 356, px0 + 10, 356]); fillP(g, '#3a3a3e');
    // 铸铁门灯
    var lx = 1604;
    rectP(g, lx - 30, 336, 60, 20); fillP(g, '#101114');
    rectP(g, lx - 8, 312, 16, 26); fillP(g, '#101114');
    K.poly(g, [lx - 34, 312, lx + 34, 312, lx + 40, 236, lx - 40, 236]); fillP(g, K.lin(g, 0, 236, 0, 312, ['#ffe6b0', '#ffb060', '#d07030']));
    g.beginPath(); g.moveTo(lx - 12, 312); g.lineTo(lx - 14, 236); g.moveTo(lx + 12, 312); g.lineTo(lx + 14, 236); strokeP(g, '#121214', 4);
    K.poly(g, [lx - 34, 312, lx + 34, 312, lx + 40, 236, lx - 40, 236]); strokeP(g, '#121214', 5);
    K.poly(g, [lx - 52, 238, lx + 52, 238, lx, 204]); fillP(g, '#121418');
    g.beginPath(); g.moveTo(lx, 206); g.lineTo(lx, 186); strokeP(g, '#121418', 5); K.ellipse(g, lx, 184, 6, 6); fillP(g, '#121418');
    bulbGlow(g, q, lx, 274, 200, '#ffb060', 0.5);
    // 杜鹃
    cuckoo(g, q, lx + 4, 172, 1.12);
    // ------- 前景：水洼、杜鹃花 -------
    puddle(g, q, 1000, 960, 330, 52, { far: 'rgba(60,70,88,0.6)', near: 'rgba(6,8,12,0.7)', refl: [[1060, 0, 60, '#a4b0c2', 0.25], [1250, 0, 40, '#ffb060', 0.3]], seed: 3 });
    puddle(g, q, 1610, 1050, 220, 30, { far: 'rgba(60,50,44,0.6)', near: 'rgba(8,8,10,0.6)', refl: [[1604, 0, 60, '#ffb060', 0.5]], seed: 4 });
    if (q.light >= 1) { // 墙灯在湿地上的倒影
      g.save(); K.poly(g, [-10, 904, 1000, 666, W, 666, W, H, -10, H]); g.clip();
      for (i = 0; i < lamps.length; i++) { var rp = wall.P(lamps[i], 1), rs2 = (wall.P(lamps[i], 1)[1] - wall.P(lamps[i], 0)[1]) / 572; g.save(); g.globalCompositeOperation = 'lighter'; g.translate(rp[0] + 50 * rs2, rp[1] + 90 * rs2); g.scale(0.25, 1.2); K.blob(g, 0, 0, 160 * rs2, '#ffa850', 0.25); g.restore(); }
      g.restore();
    }
    if (q.light >= 1) { K.pool(g, 1604, 1010, 300, 50, '#ffb060', 0.12); }
    azalea(g, q, -30, 820, 470, 1080, 13);
    if (q.model >= 1) { r = RNG(14); for (i = 0; i < K.byModel(q, 0, 6, 12); i++) { K.ellipse(g, 480 + r() * 600, 990 + r() * 70, 7, 4, r() * 3); fillP(g, 'rgba(190,24,58,0.8)'); } }
    rainVeil(g, q, 0, 0, W, H, 0.04, 9, 0.3);
    finish(g, q, { vig: 0.5 });
  }

  DM.HDBG.def('title', {
    outdoor: true,
    draw: function (g, q) { drawTitle(g, q); },
    lights: [
      { x: 1604, y: 274, r: 220, color: '#ffb060', i: 0.55, flicker: 0.06, kind: 'lamp' },
      { x: 520, y: 309, r: 90, color: '#ff4030', i: 0.5, flicker: 0, kind: 'glow' },
      { x: 1520, y: 170, r: 260, color: '#c8d4e8', i: 0.25, flicker: 0, kind: 'moon' }
    ],
    key: { x: 0.5, color: '#b4c0d8', amb: '#141a28', rim: 0.55 }
  });

  /* =================================================================
   * 地图 map：不归谷的旧测绘图（受潮的黄纸、墨线、晕渲与等高线）。
   * 鹃川由北（上）向南（下）流；谷口（左下）是鹃川隧道；谷中段是五翼放射状的监狱。
   * 各区域按 DM.AREAS 的坐标（x4）摆放；引擎把区域按钮居中放在这些点上，所以按钮处不写字。
   * 左上角留给引擎的标题「不归谷」。
   * ================================================================= */
  var MP = { gate: [600, 840], admin: [784, 672], center: [960, 512], wings: [1200, 416], yard: [1080, 672], gallows: [1440, 280], chapel: [784, 400], utility: [560, 560], valley: [280, 240], tunnel: [360, 1000], elsewhere: [80, 1000] };
  (function () { var A = DM.AREAS; if (!A) return; for (var k in MP) if (A[k] && A[k].map) MP[k] = [A[k].map[0] * 4, A[k].map[1] * 4]; })();

  function drawMap(g, q) {
    var i, j, r, P = MP;
    var ink = '#3a2a1e', inkL = 'rgba(58,42,30,0.5)', inkF = 'rgba(58,42,30,0.22)', paper = '#e6d8b8', red = '#b0281e';
    rectP(g, 0, 0, W, H); paint(g, q, paper, 'paper', 0.7, 160);
    // 受潮的水渍
    r = RNG(5);
    for (i = 0; i < K.byModel(q, 2, 5, 8); i++) {
      var sx = r() * W, sy = r() * H, sr = r.range(80, 220);
      K.blob(g, sx, sy, sr, '#a88a5a', 0.12);
      if (q.model >= 1) { g.beginPath(); smoothPath(g, (function () { var p = [], n = 14; for (var k = 0; k < n; k++) { var a = k / n * TAU, kk = 0.75 + 0.3 * fbm(k * 0.7, i, 2, 9); p.push(sx + Math.cos(a) * sr * 0.8 * kk, sy + Math.sin(a) * sr * 0.8 * kk); } return p; })(), true, true); strokeP(g, 'rgba(140,100,50,0.22)', 2.5); }
    }
    // ---- 地形：两侧的山（等高线 + 晕渲） ----
    var peaks = [[60, 520, 330, 7], [120, 860, 230, 5], [130, 120, 200, 5], [1850, 330, 380, 8], [1800, 820, 260, 6], [1040, -40, 260, 5], [620, -60, 200, 4], [1500, 1150, 200, 4], [700, 1160, 160, 3]];
    for (i = 0; i < peaks.length; i++) {
      var pk = peaks[i], nl = Math.min(pk[3], K.byModel(q, 3, 5, 8));
      for (j = nl; j >= 1; j--) {
        var rad = pk[2] * j / pk[3], pts = [], n = K.byModel(q, 14, 24, 36);
        for (var k = 0; k < n; k++) { var a = k / n * TAU, kk = 0.72 + 0.5 * fbm(Math.cos(a) * 1.3 + i * 5, Math.sin(a) * 1.3 + j * 0.37, 3, 21); pts.push(pk[0] + Math.cos(a) * rad * kk * 1.15, pk[1] + Math.sin(a) * rad * kk); }
        smoothPath(g, pts, true); fillP(g, 'rgba(120,96,60,0.045)');
        smoothPath(g, pts, true); strokeP(g, j % 4 === 0 ? inkL : inkF, j % 4 === 0 ? 2 : 1.3);
      }
    }
    // 杉林记号（小的尖顶）
    r = RNG(7); g.beginPath();
    var forests = [[20, 300, 200, 420], [40, 700, 200, 260], [1640, 120, 260, 520], [1660, 700, 240, 260], [700, 40, 560, 120], [480, 980, 260, 100], [1280, 960, 300, 100]];
    for (i = 0; i < forests.length; i++) {
      var f = forests[i], nf = K.byModel(q, 10, 22, 36);
      for (j = 0; j < nf; j++) { var tx = f[0] + r() * f[2], ty = f[1] + r() * f[3]; g.moveTo(tx - 5, ty); g.lineTo(tx, ty - 14); g.lineTo(tx + 5, ty); g.moveTo(tx, ty); g.lineTo(tx, ty + 4); }
    }
    strokeP(g, inkL, 1.4);
    // ---- 鹃川 ----
    var river = [300, -30, 270, 120, 300, 240, 330, 400, 380, 560, 350, 720, 320, 860, 270, 980, 230, 1110];
    g.beginPath(); smoothPath(g, river, false, true); strokeP(g, 'rgba(70,96,110,0.35)', 46);
    g.beginPath(); smoothPath(g, river, false, true); strokeP(g, 'rgba(120,150,160,0.35)', 30);
    if (q.model >= 1) { // 河流的水线
      var Rv = densify(river, 18); g.beginPath();
      for (i = 0; i < Rv.length - 2; i += 4) { g.moveTo(Rv[i] - 8, Rv[i + 1]); g.quadraticCurveTo(Rv[i], Rv[i + 1] + 5, Rv[i] + 8, Rv[i + 1]); }
      strokeP(g, 'rgba(50,70,80,0.4)', 1.2);
    }
    g.beginPath(); smoothPath(g, river.map(function (v, idx) { return idx % 2 ? v : v - 22; }), false, true); strokeP(g, ink, 1.8);
    g.beginPath(); smoothPath(g, river.map(function (v, idx) { return idx % 2 ? v : v + 22; }), false, true); strokeP(g, ink, 1.8);
    // ---- 道路：谷口隧道 → 正门；正门 → 沿河往北（寺、桥、锯木厂） ----
    var road1 = [380, 1090, 400, 990, 470, 930, 560, 900, 620, 912];
    var road2 = [470, 930, 430, 800, 420, 640, 400, 480, 360, 330, 330, 250, 420, 170, 500, 120];
    function roadLine(pts, w) { g.beginPath(); smoothPath(g, pts, false, true); strokeP(g, ink, w + 4); g.beginPath(); smoothPath(g, pts, false, true); strokeP(g, paper, w); }
    roadLine(road1, 8); roadLine(road2, 6);
    // 不归桥（过河的小桥）
    g.beginPath(); g.moveTo(262, 262); g.lineTo(336, 246); g.moveTo(266, 276); g.lineTo(340, 260); strokeP(g, ink, 3);
    g.beginPath(); g.moveTo(258, 254); g.lineTo(266, 262); g.moveTo(336, 246); g.lineTo(344, 238); g.moveTo(262, 284); g.lineTo(266, 276); g.moveTo(340, 260); g.lineTo(346, 268); strokeP(g, ink, 2);
    g.beginPath(); smoothPath(g, [300, 268, 220, 230, 170, 200], false, true); strokeP(g, ink, 2);
    // 鹃川寺（西岸）：正殿、钟楼、石阶；后山的墓
    rectP(g, 120, 160, 60, 36); fillP(g, ink); rectP(g, 196, 150, 18, 18); fillP(g, ink);
    g.beginPath(); for (i = 0; i < 5; i++) { g.moveTo(186, 200 + i * 6); g.lineTo(206, 200 + i * 6); } strokeP(g, ink, 1.5);
    g.beginPath(); for (i = 0; i < 6; i++) { var gxp = 70 + (i % 3) * 14, gyp = 104 + Math.floor(i / 3) * 14; g.rect(gxp, gyp, 6, 9); } fillP(g, inkL);
    // 锯木厂址（东岸北）：虚线的建物
    g.save(); if (g.setLineDash) g.setLineDash([6, 5]); rectP(g, 470, 90, 90, 50); strokeP(g, ink, 2); if (g.setLineDash) g.setLineDash([]); g.restore();
    K.ellipse(g, 515, 115, 11, 11); strokeP(g, ink, 1.5);
    // 官舍街（废）
    r = RNG(11); g.beginPath();
    for (i = 0; i < K.byModel(q, 8, 14, 18); i++) { var hx = 1580 + (i % 6) * 34 + r.range(-4, 4), hy = 880 + Math.floor(i / 6) * 40 + r.range(-4, 4); g.rect(hx, hy, 22, 16); }
    strokeP(g, ink, 1.8);
    roadLine([800, 960, 1100, 990, 1400, 980, 1560, 930], 5);
    // ---- 监狱：外墙 ----
    var wall = [520, 900, 448, 640, 500, 360, 700, 220, 1000, 160, 1340, 140, 1590, 200, 1630, 460, 1510, 770, 1220, 910, 860, 958];
    K.poly(g, wall); fillP(g, 'rgba(150,80,50,0.10)');
    if (q.model >= 1) { K.poly(g, wall); g.save(); g.clip(); g.beginPath(); for (i = -60; i < 60; i++) { g.moveTo(400 + i * 26, 100); g.lineTo(400 + i * 26 + 900, 1000); } strokeP(g, 'rgba(120,70,40,0.10)', 1.2); g.restore(); }
    K.poly(g, wall); strokeP(g, ink, 9); K.poly(g, wall); strokeP(g, '#c06a4a', 4);
    // 正门的缺口
    rectP(g, 596, 900, 50, 28); fillP(g, paper); g.beginPath(); g.moveTo(596, 896); g.lineTo(596, 932); g.moveTo(646, 904); g.lineTo(646, 940); strokeP(g, ink, 5);
    // 看守塔（墙角的小方块）
    var towers = [[448, 640], [700, 220], [1340, 140], [1590, 200], [1630, 460], [1510, 770], [860, 958]];
    for (i = 0; i < towers.length; i++) { rectP(g, towers[i][0] - 11, towers[i][1] - 11, 22, 22); fillP(g, ink); }
    // ---- 轴线框架：从中央看守所指向正门 ----
    var Cx = P.center[0], Cy = P.center[1];
    function obox(cx, cy, ang, len0, len1, wd, style, lw) {
      var ca = Math.cos(ang), sa = Math.sin(ang), px = -sa, py = ca;
      var pts = [cx + ca * len0 + px * wd / 2, cy + sa * len0 + py * wd / 2, cx + ca * len1 + px * wd / 2, cy + sa * len1 + py * wd / 2, cx + ca * len1 - px * wd / 2, cy + sa * len1 - py * wd / 2, cx + ca * len0 - px * wd / 2, cy + sa * len0 - py * wd / 2];
      K.poly(g, pts); fillP(g, style || 'rgba(170,90,60,0.55)'); K.poly(g, pts); strokeP(g, ink, lw || 2.5);
      return pts;
    }
    var D2R = PI / 180, wingA = [-118, -78, -38, 2, 80];
    for (i = 0; i < wingA.length; i++) {
      var wa = wingA[i] * D2R;
      obox(Cx, Cy, wa, 50, 360, 58);
      if (q.model >= 1) { // 牢房的隔墙
        g.beginPath(); for (j = 0; j < 14; j++) { var d = 70 + j * 20, ex = Cx + Math.cos(wa) * d, ey = Cy + Math.sin(wa) * d, nx2 = -Math.sin(wa), ny2 = Math.cos(wa); g.moveTo(ex + nx2 * 29, ey + ny2 * 29); g.lineTo(ex + nx2 * 14, ey + ny2 * 14); g.moveTo(ex - nx2 * 29, ey - ny2 * 29); g.lineTo(ex - nx2 * 14, ey - ny2 * 14); } strokeP(g, inkL, 1.2);
      }
      var lx2 = Cx + Math.cos(wa) * 330, ly2 = Cy + Math.sin(wa) * 330;
      sign(g, ['一', '二', '三', '四', '五'][i], lx2, ly2, 22, '#f4ead4', { weight: 'bold' });
    }
    // 中庭：四舍与五舍之间扇形的碎石地（点）
    if (q.model >= 1) { r = RNG(13); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 160, 300); i++) { var fa = (8 + r() * 66) * D2R, fd = r.range(90, 330); var fx2 = Cx + Math.cos(fa) * fd, fy2 = Cy + Math.sin(fa) * fd; g.moveTo(fx2 + 1.6, fy2); g.arc(fx2, fy2, 1.6, 0, TAU); } fillP(g, inkL); }
    // 中央看守所（八角形）
    g.beginPath(); for (i = 0; i < 8; i++) { var oa = (i + 0.5) / 8 * TAU; if (i) g.lineTo(Cx + Math.cos(oa) * 64, Cy + Math.sin(oa) * 64); else g.moveTo(Cx + Math.cos(oa) * 64, Cy + Math.sin(oa) * 64); } g.closePath();
    fillP(g, 'rgba(150,60,40,0.75)'); strokeP(g, ink, 3);
    K.ellipse(g, Cx, Cy, 18, 18); fillP(g, paper); strokeP(g, ink, 2);
    // 管理栋（正门与中央看守所之间，横长两层）
    var axA = Math.atan2(P.gate[1] + 70 - Cy, P.gate[0] + 20 - Cx);
    obox(Cx, Cy, axA, 64, 190, 46, 'rgba(170,90,60,0.55)');
    var adm = obox(Cx + Math.cos(axA) * 250, Cy + Math.sin(axA) * 250, axA + PI / 2, -170, 170, 76, 'rgba(170,90,60,0.65)', 3);
    void adm;
    // 教诲堂
    obox(P.chapel[0], P.chapel[1] + 30, -0.3, -50, 50, 54, 'rgba(170,90,60,0.5)');
    // 浴场·锅炉房（烟囱的圆）
    obox(P.utility[0] + 10, P.utility[1] + 40, PI / 2 - 0.2, -60, 60, 80, 'rgba(170,90,60,0.5)');
    K.ellipse(g, P.utility[0] + 56, P.utility[1] + 72, 9, 9); fillP(g, ink);
    if (q.model >= 1) { g.beginPath(); g.moveTo(P.utility[0] + 60, P.utility[1] + 62); g.bezierCurveTo(P.utility[0] + 90, P.utility[1] + 40, P.utility[0] + 70, P.utility[1] + 20, P.utility[0] + 100, P.utility[1] + 4); strokeP(g, inkL, 1.5); }
    // 刑场：内墙圈起来的小院（东北角）
    var gx2 = P.gallows[0], gy2 = P.gallows[1];
    rectP(g, gx2 - 100, gy2 - 76, 200, 150); fillP(g, 'rgba(60,40,30,0.12)');
    rectP(g, gx2 - 100, gy2 - 76, 200, 150); strokeP(g, ink, 4);
    rectP(g, gx2 - 56, gy2 + 20, 110, 40); fillP(g, 'rgba(170,90,60,0.6)'); strokeP(g, ink, 2);
    rectP(g, gx2 - 14, gy2 + 34, 14, 14); strokeP(g, red, 2);
    // 后巷（内墙与外墙之间，红土）：点线
    g.save(); if (g.setLineDash) g.setLineDash([3, 7]); g.beginPath(); g.moveTo(gx2 - 120, gy2 - 96); g.lineTo(gx2 + 120, gy2 - 96); g.lineTo(gx2 + 130, gy2 + 90); strokeP(g, '#9a4a2a', 3); if (g.setLineDash) g.setLineDash([]); g.restore();
    // 无缘墓（外墙内侧东南角的小墓碑）
    g.beginPath(); for (i = 0; i < 8; i++) { var bxm = 1400 + (i % 4) * 16, bym = 740 + Math.floor(i / 4) * 18; g.moveTo(bxm, bym + 10); g.lineTo(bxm, bym); g.arc(bxm + 4, bym, 4, PI, 0); g.lineTo(bxm + 8, bym + 10); } strokeP(g, ink, 1.6);
    // 前庭的老樟树（圆形树冠记号）
    K.ellipse(g, 560, 862, 22, 20); strokeP(g, ink, 2); K.ellipse(g, 560, 862, 12, 11); strokeP(g, inkL, 1.4);
    // ---- 鹃川隧道（谷口）：括号记号，红铅笔打 X ----
    var tnx = P.tunnel[0] + 20, tny = P.tunnel[1] - 30;
    g.beginPath(); g.moveTo(tnx - 30, tny - 30); g.quadraticCurveTo(tnx - 18, tny, tnx - 30, tny + 30); g.moveTo(tnx + 30, tny - 30); g.quadraticCurveTo(tnx + 18, tny, tnx + 30, tny + 30); strokeP(g, ink, 4);
    g.save(); if (g.setLineDash) g.setLineDash([10, 8]); g.beginPath(); g.moveTo(tnx - 4, tny + 30); g.lineTo(tnx - 10, H + 10); g.moveTo(tnx + 16, tny + 30); g.lineTo(tnx + 10, H + 10); strokeP(g, ink, 2); if (g.setLineDash) g.setLineDash([]); g.restore();
    g.beginPath(); g.moveTo(tnx - 40, H - 52); g.lineTo(tnx + 40, H - 12); g.moveTo(tnx + 40, H - 52); g.lineTo(tnx - 40, H - 12); strokeP(g, K.rgba(red, 0.85), 5);
    // ---- 地名（不放在按钮上） ----
    function lab(t, x, y, sz, col, o) { sign(g, t, x, y, sz, col || ink, o || {}); }
    vtext(g, '鹃川', 300, 590, 32, 'rgba(40,60,70,0.75)', { weight: 'bold' });
    lab('不归桥', 300, 312, 20, ink);
    lab('鹃川寺', 150, 140, 20, ink);
    lab('锯木厂址', 600, 82, 20, ink);
    lab('官舍街（废）', 1690, 1000, 20, ink);
    lab('鹃 岳', 1800, 300, 34, 'rgba(58,42,30,0.6)', { weight: 'bold' });
    lab('无缘墓', 1430, 712, 16, ink);
    lab('塌方', tnx + 92, H - 34, 22, K.rgba(red, 0.9), { weight: 'bold' });
    // 图廓（双线框）
    rectP(g, 20, 20, W - 40, H - 40); strokeP(g, ink, 4);
    rectP(g, 32, 32, W - 64, H - 64); strokeP(g, inkL, 1.5);
    // 右下：图题框、比例尺、指北针
    var cx = 1830, cy = 120;
    K.ellipse(g, cx, cy, 46, 46); strokeP(g, ink, 2);
    K.poly(g, [cx, cy - 60, cx + 12, cy, cx, cy + 60, cx - 12, cy]); strokeP(g, ink, 2);
    K.poly(g, [cx, cy - 60, cx + 12, cy, cx - 12, cy]); fillP(g, ink);
    lab('北', cx, cy - 78, 22, ink, { weight: 'bold' });
    // 图题（右下的方框）
    var tbx = 1550, tby = 1004 - 96;
    rectP(g, tbx - 2, tby, 330, 96); fillP(g, K.rgba(paper, 0.94)); rectP(g, tbx - 2, tby, 330, 96); strokeP(g, ink, 2.5);
    lab('不归谷监狱　配置略图', tbx + 163, tby + 32, 24, ink, { weight: 'bold' });
    lab('明治四十一年竣工　昭和三十年修订', tbx + 163, tby + 66, 15, ink);
    rectP(g, tbx + 20, tby + 80, 140, 6); strokeP(g, ink, 1.5); rectP(g, tbx + 20, tby + 80, 70, 6); fillP(g, ink);
    // 红色的检印
    if (q.model >= 1) { K.ellipse(g, tbx + 290, tby + 66, 20, 20); strokeP(g, K.rgba(red, 0.7), 3); lab('印', tbx + 290, tby + 66, 20, K.rgba(red, 0.7), { weight: 'bold' }); }
    // 旧纸：折痕、边缘的焦黄
    if (q.light >= 1) {
      g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2 + 6, H); g.moveTo(0, H / 2 + 4); g.lineTo(W, H / 2 - 6); strokeP(g, 'rgba(120,96,60,0.16)', 3);
      g.beginPath(); g.moveTo(W / 2 + 3, 0); g.lineTo(W / 2 + 9, H); strokeP(g, 'rgba(255,250,236,0.22)', 2);
      g.save(); g.globalCompositeOperation = 'multiply'; rectP(g, 0, 0, W, H); fillP(g, K.rad(g, W / 2, H / 2, H * 0.4, W * 0.62, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(170,120,60,0.5)']])); g.restore();
    }
  }

  DM.HDBG.def('map', {
    outdoor: false,   // 纸上的图，不下雨
    draw: function (g, q) { drawMap(g, q); },
    lights: [],
    key: { x: -0.3, color: '#fff4e0', amb: '#8a7a60', rim: 0 }
  });

  /* =================================================================
   * 鹃川隧道 tunnel：谷口的老隧道。正面是切石砌的洞门（拱圈、要石、刻着隧道名的石匾），
   * 洞里一盏盏钠灯伸向深处；洞门上方是渗水的山坡与杉林；右边是护栏外涨水的鹃川与对岸的山。
   * collapse：洞口被泥石与断木堵死，路障上的警示灯在雨里闪，山坡上露出塌方的黄土。
   * ================================================================= */
  var TN = { cx: 960, spring: 520, rad: 262, x0: 698, x1: 1222, road: 842, vpx: 960, vpy: 598 };
  function archPath(g, cx, spring, rad, bottom) {
    g.beginPath(); g.moveTo(cx - rad, bottom); g.lineTo(cx - rad, spring); g.arc(cx, spring, rad, PI, 0); g.lineTo(cx + rad, bottom); g.closePath();
  }
  // 隧道内部（透视）：衬砌的接缝环、两侧的钠灯、湿路面的倒影、远处的出口
  function tunnelInside(g, q, lit) {
    var i, vx = TN.vpx, vy = TN.vpy;
    archPath(g, TN.cx, TN.spring, TN.rad, TN.road); fillP(g, '#0a0a0c');
    g.save(); archPath(g, TN.cx, TN.spring, TN.rad, TN.road); g.clip();
    var n = K.byModel(q, 8, 14, 22);
    for (i = n; i >= 0; i--) {
      var k = Math.pow(0.86, i * 1.35), cx = vx + (TN.cx - vx) * k, sp = vy + (TN.spring - vy) * k, rad = TN.rad * k, bot = vy + (TN.road - vy) * k;
      archPath(g, cx, sp, rad, bot);
      var tone = 0.25 + 0.75 * k;
      fillP(g, mixc('#0c0a08', lit ? '#4a3420' : '#2a2a2c', tone * (i % 2 ? 0.55 : 0.68)));
      archPath(g, cx, sp, rad, bot); strokeP(g, 'rgba(0,0,0,0.35)', Math.max(1, 4 * k));
    }
    // 路面（洞内）
    K.poly(g, [TN.x0 - 40, TN.road + 2, TN.x1 + 40, TN.road + 2, vx + 18, vy + 2, vx - 18, vy + 2]); fillP(g, K.lin(g, 0, vy, 0, TN.road, ['#1a140e', '#2a2018']));
    g.beginPath(); g.moveTo(vx, vy + 4); g.lineTo(TN.cx, TN.road); strokeP(g, 'rgba(230,200,120,0.5)', 3);
    // 远处的出口（一点灰光）
    archPath(g, vx, vy - 12, 14, vy + 4); fillP(g, 'rgba(150,156,160,0.55)');
    if (lit) {
      // 两侧的钠灯（成排地伸向深处）
      var nl = K.byModel(q, 5, 7, 9);
      for (i = 0; i < nl; i++) {
        var kk = Math.pow(0.8, i * 1.25 + 0.2), cxl = vx + (TN.cx - vx) * kk, spl = vy + (TN.spring - vy) * kk, rl = TN.rad * kk;
        for (var sd = -1; sd <= 1; sd += 2) {
          var a = sd < 0 ? PI + 0.62 : -0.62, lx = cxl + Math.cos(a) * rl * 0.94, ly = spl + Math.sin(a) * rl * 0.94, lw = 26 * kk, lh = 9 * kk;
          rectP(g, lx - lw / 2, ly - lh / 2, lw, lh); fillP(g, '#ffd08a');
          if (q.light >= 1) K.glow(g, lx, ly, 120 * kk, '#ff9a3a', 0.5);
          if (q.light >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.translate(lx * 0.7 + vx * 0.3, vy + (TN.road - vy) * kk * 0.92); g.scale(0.25, 1); K.blob(g, 0, 0, 60 * kk, '#ffa040', 0.35); g.restore(); }
        }
      }
      if (q.light >= 2) K.glow(g, vx, vy - 60, 300, '#ff8a2a', 0.25);
    }
    g.restore();
  }
  function stoneFace(g, q, x0, y0, x1, y1, o) {
    o = o || {};
    return bricks(g, q, { xn: x0, yn0: y0, yn1: y1, xf: x1, yf0: o.yf0 === undefined ? y0 : o.yf0, yf1: o.yf1 === undefined ? y1 : o.yf1, nx: o.nx || 10, ny: o.ny || 10, seed: o.seed || 31, wet: o.wet === undefined ? 0.7 : o.wet,
      col: o.col || '#6e6a62', dk: o.dk || '#57534c', lt: o.lt || '#86817a', mortar: o.mortar || '#2a2823', moss: o.moss || 1, efflo: o.efflo, light: o.light, vary: o.vary === undefined ? 0.45 : o.vary });
  }
  function drawTunnel(g, q, v) {
    var i, r, collapse = v === 'collapse';
    // 右上：天空与对岸的山
    skyField(g, q, { y: 0, h: 700, gx: 0.86, gy: 0.3, gs: 0.35, cover: 0.75, slant: 0.5, seed: 41 });
    rainVeil(g, q, 1300, 0, 620, 640, 0.08, 3, 0.3);
    var far = mount(g, q, { base: 660, h: 300, amp: 40, seed: 7, color: '#202a26', top: '#3a4440', shape: function (t) { return 0.3 + 0.7 * t; } });
    cedarRidge(g, q, far, { h: 46, color: '#18221e', seed: 8, rows: 3, x0: 1300 });
    mistBand(g, q, 500, 160, '#8a949a', 0.35, 9);
    // 山坡（占满画面上部与左侧）：杉林一层层压下来
    var slopeL = [-20, -20, 1500, -20, 1560, 120, 1480, 300, 1440, 520, 1400, 700, -20, 700];
    K.poly(g, slopeL); fillP(g, K.lin(g, 0, 0, 0, 700, ['#1e2a24', '#16201a']));
    var rows = [[60, 26, '#22302a'], [120, 22, '#1c2822'], [180, 18, '#17221c']];
    for (i = 0; i < rows.length; i++) {
      var ry = rows[i][0], base = [-20, ry, 600, ry - 10, 1100, ry + 10, 1380, ry + 30, 1500, ry + 80];
      cedarRidge(g, q, base, { h: 120 - i * 20, step: rows[i][1], color: rows[i][2], seed: 50 + i, rows: 1, x0: -20, x1: 1420 + i * 30, bot: 700, lit: 'rgba(120,150,130,0.25)' });
      if (i < 2) mistBand(g, q, ry + 60, 60, '#6a7a74', 0.18, 60 + i);
    }
    // 左边：坡脚的岩石、灌木与近处的杉
    K.poly(g, [-20, 560, 120, 520, 300, 560, 400, 620, 400, 860, -20, 860]); paint(g, q, K.lin(g, 0, 520, 0, 860, ['#3a3e38', '#24282a']), 'rock', 0.6, 110);
    r = RNG(15);
    for (i = 0; i < K.byModel(q, 6, 12, 20); i++) K.blob(g, r.range(-20, 420), r.range(560, 860), r.range(30, 70), i % 2 ? '#1c2a20' : '#283a2a', 0.8);
    sugi(g, q, 90, 900, 900, { seed: 3, col: '#16241c', bark: '#4a3226' });
    sugi(g, q, 250, 880, 700, { seed: 4, col: '#1a2a20', bark: '#4a3226' });
    // 洞门上方的土坡（湿的草与岩）
    K.poly(g, [400, 260, 520, 170, 960, 150, 1400, 170, 1540, 260, 1540, 700, 400, 700]);
    paint(g, q, K.lin(g, 0, 150, 0, 300, ['#2a3a28', '#1e2a1e']), 'noise', 0.5, 90);
    if (q.model >= 1) { r = RNG(17); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 160, 320); i++) { var gx = r.range(420, 1520), gy = r.range(160, 260); g.moveTo(gx, gy); g.lineTo(gx + r.range(-6, 6), gy - r.range(6, 16)); } strokeP(g, 'rgba(90,120,80,0.5)', 1.5); }
    if (collapse) { // 塌方露出的黄土与断木（树被冲走的一道疤）
      var scar = [760, -20, 1120, -20, 1200, 60, 1170, 140, 1080, 186, 900, 196, 790, 150, 730, 70];
      smoothPath(g, scar, true); paint(g, q, K.lin(g, 0, 0, 0, 200, ['#6a5034', '#4e3a26']), 'rock', 0.6, 90);
      if (q.light >= 1) { smoothPath(g, scar, true); fillP(g, K.lin(g, 760, 0, 1200, 0, ['rgba(255,255,255,0.06)', 'rgba(0,0,0,0.25)'])); }
      r = RNG(19);
      for (i = 0; i < K.byModel(q, 2, 5, 8); i++) { var lx0 = r.range(800, 1120), ly0 = r.range(30, 170), la = r.range(-0.9, 0.9), ll = r.range(60, 120); g.save(); g.translate(lx0, ly0); g.rotate(la); K.rr(g, -ll, -5, ll * 2, 10, 5); fillP(g, '#2e2018'); K.ellipse(g, ll, 0, 3, 5); fillP(g, '#a88a60'); g.restore(); }
      if (q.model >= 1) { g.beginPath(); for (i = 0; i < 10; i++) { var wx = r.range(800, 1150), wy = r.range(20, 120); g.moveTo(wx, wy); g.lineTo(wx + r.range(-6, 6), wy + r.range(30, 70)); } strokeP(g, 'rgba(200,190,160,0.25)', 2); }
    }
    // ---- 洞门 ----
    // 两侧的翼墙（斜向）
    bricks(g, q, { xn: 380, yn0: 330, yn1: 960, xf: 560, yf0: 190, yf1: 860, nx: 4, ny: 16, seed: 33, wet: 0.7, col: '#5e5a54', dk: '#4a4741', lt: '#76716a', mortar: '#25231f', light: 'rgba(0,0,0,0.25)', vary: 0.4 });
    bricks(g, q, { xn: 1540, yn0: 330, yn1: 940, xf: 1360, yf0: 190, yf1: 860, nx: 4, ny: 16, seed: 34, wet: 0.7, col: '#5e5a54', dk: '#4a4741', lt: '#76716a', mortar: '#25231f', light: 'rgba(0,0,0,0.35)', vary: 0.4 });
    var face = stoneFace(g, q, 560, 168, 1360, 860, { nx: 14, ny: 16, seed: 35 });
    void face;
    // 压顶（檐）
    K.poly(g, [540, 168, 1380, 168, 1380, 140, 540, 140]); paint(g, q, K.lin(g, 0, 140, 0, 168, ['#8a867c', '#4a4740']), 'rock', 0.5, 48);
    if (q.light >= 1) { rectP(g, 540, 168, 840, 14); fillP(g, 'rgba(0,0,0,0.35)'); }
    // 拱圈（放射状的楔石）与要石
    var cx = TN.cx, sp = TN.spring, R0 = TN.rad, R1 = TN.rad + 58, nv = 15;
    for (i = 0; i < nv; i++) {
      var a0 = PI + i / nv * PI, a1 = PI + (i + 1) / nv * PI, key = i === (nv - 1) / 2;
      var e1 = key ? 22 : 0;
      g.beginPath(); g.moveTo(cx + Math.cos(a0) * R0, sp + Math.sin(a0) * R0); g.lineTo(cx + Math.cos(a0) * (R1 + e1), sp + Math.sin(a0) * (R1 + e1)); g.lineTo(cx + Math.cos(a1) * (R1 + e1), sp + Math.sin(a1) * (R1 + e1)); g.lineTo(cx + Math.cos(a1) * R0, sp + Math.sin(a1) * R0); g.closePath();
      paint(g, q, mixc('#7a766c', '#9a958a', (i * 37 % 10) / 10), 'rock', 0.5, 60);
      strokeP(g, '#26241f', 3);
    }
    for (i = 0; i < 4; i++) { // 拱脚以下的竖向镶边石
      var yy = sp + i * 80;
      rectP(g, cx - R1, yy, 58, 80); paint(g, q, mixc('#6e6a62', '#8a857b', i % 2 ? 0.2 : 0.6), 'rock', 0.5, 60); strokeP(g, '#26241f', 3);
      rectP(g, cx + R0, yy, 58, 80); paint(g, q, mixc('#6e6a62', '#8a857b', i % 2 ? 0.6 : 0.2), 'rock', 0.5, 60); strokeP(g, '#26241f', 3);
    }
    // 石匾
    var px = 800, py = 176;
    rectP(g, px - 8, py - 8, 336, 80); fillP(g, '#4a4740');
    rectP(g, px, py, 320, 64); paint(g, q, K.lin(g, 0, py, 0, py + 64, ['#a8a498', '#7e7a70']), 'rock', 0.45, 48);
    if (q.light >= 1) sign(g, '鹃 川 隧 道', 961.5, py + 33.5, 40, 'rgba(255,255,255,0.25)', { weight: 'bold' });
    sign(g, '鹃 川 隧 道', 960, py + 32, 40, '#2a2620', { weight: 'bold' });
    // 洞内
    if (!collapse) tunnelInside(g, q, true);
    else {
      tunnelInside(g, q, true);
      // 泥石与断木把洞口堵死，只在拱顶留一线缝
      g.save(); archPath(g, cx, sp, R0, TN.road); g.clip();
      var heap = [TN.x0 - 20, TN.road + 10, TN.x0 - 20, 380, 760, 330, 820, 300, 900, 288, 960, 300, 1040, 286, 1120, 310, 1200, 360, TN.x1 + 20, 400, TN.x1 + 20, TN.road + 10];
      K.poly(g, heap); paint(g, q, K.lin(g, 0, 280, 0, TN.road, ['#5a4430', '#463424', '#34261a']), 'rock', 0.7, 110);
      if (q.light >= 1) { K.poly(g, heap); fillP(g, K.lin(g, TN.x0, 0, TN.x1, 0, ['rgba(255,240,220,0.06)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.25)'])); }
      r = RNG(23);
      for (i = 0; i < K.byModel(q, 3, 5, 7); i++) { // 断木（杉）：带树皮、断口发白
        var lx = r.range(760, 1160), ly = r.range(360, 760), la2 = r.range(-0.75, 0.75), len = r.range(140, 220), lw = r.range(22, 34);
        g.save(); g.translate(lx, ly); g.rotate(la2);
        K.rr(g, -len, -lw / 2, len * 2, lw, lw / 2); paint(g, q, K.lin(g, 0, -lw / 2, 0, lw / 2, ['#6a4a34', '#4a3022', '#22160e']), 'bark', 0.6, 40, 3, 1);
        g.beginPath(); g.moveTo(len - 4, -lw / 2); for (var sp2 = 0; sp2 < 5; sp2++) g.lineTo(len + (sp2 % 2 ? 14 : 2), -lw / 2 + lw * (sp2 + 1) / 5); g.lineTo(len - 4, lw / 2); g.closePath(); fillP(g, '#c8a878');
        if (q.light >= 1) { g.beginPath(); g.moveTo(-len + 8, -lw / 2 + 2); g.lineTo(len - 8, -lw / 2 + 2); strokeP(g, 'rgba(200,210,220,0.3)', 2); }
        g.restore();
      }
      for (i = 0; i < K.byModel(q, 8, 14, 22); i++) { // 石块（上面受光）
        var bx = r.range(TN.x0, TN.x1), by = r.range(380, TN.road - 10), br = r.range(16, 50);
        var stp = []; for (var kk = 0; kk < 7; kk++) { var aa = kk / 7 * TAU; stp.push(bx + Math.cos(aa) * br * r.range(0.75, 1.1), by + Math.sin(aa) * br * 0.65 * r.range(0.75, 1.1)); }
        K.poly(g, stp); fillP(g, K.lin(g, 0, by - br * 0.6, 0, by + br * 0.6, ['#8a857a', '#5a564e', '#2e2c28']));
        if (q.tex > 0) { K.poly(g, stp); grain(g, q, 'rock', 0.5, 40); }
      }
      if (q.light >= 1) { K.poly(g, heap); fillP(g, K.lin(g, 0, 300, 0, TN.road, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)'])); }
      g.restore();
      // 拱顶的缝里漏出的灯光
      if (q.light >= 1) K.glow(g, 960, 278, 60, '#ff9a3a', 0.4);
    }
    // 洞门石面的水痕（拱顶往下淌）
    if (q.model >= 1) { r = RNG(29); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 12, 24); i++) { var sx = r.range(580, 1340), s0 = r.range(150, 250); g.moveTo(sx, s0); g.lineTo(sx + r.range(-4, 4), s0 + r.range(80, 300)); } strokeP(g, 'rgba(10,14,14,0.25)', 5); }
    // ---- 路面 ----
    var road = [TN.x0 - 60, TN.road, TN.x1 + 40, TN.road, 1660, H, 240, H];
    K.poly(g, [-20, 840, W + 20, 840, W + 20, H, -20, H]); fillP(g, '#1e2420');
    K.poly(g, road); paint(g, q, K.lin(g, 0, TN.road, 0, H, ['#2e3236', '#24282c', '#1a1d20']), 'fine', 0.45, 48, 1, 0.5);
    // 路边线与中心线
    g.beginPath(); g.moveTo(TN.x0 - 40, TN.road + 2); g.lineTo(300, H); g.moveTo(TN.x1 + 20, TN.road + 2); g.lineTo(1600, H); strokeP(g, 'rgba(220,220,214,0.6)', 5);
    r = RNG(37); g.beginPath();
    for (i = 0; i < 6; i++) { var t0 = Math.pow(i / 6, 1.7), t1 = Math.pow((i + 0.5) / 6, 1.7); g.moveTo(lerp(960, 960, t0), lerp(TN.road, H, t0)); g.lineTo(960, lerp(TN.road, H, t1)); }
    strokeP(g, 'rgba(230,200,110,0.7)', 6);
    // 洞口漏出的灯光在湿路面上的倒影
    if (q.light >= 1 && !collapse) { g.save(); K.poly(g, road); g.clip(); g.globalCompositeOperation = 'lighter'; g.translate(960, 930); g.scale(0.9, 1); K.blob(g, 0, 0, 200, '#ff9a40', 0.28); g.restore(); }
    puddle(g, q, 760, 960, 150, 24, { far: 'rgba(110,118,126,0.5)', near: 'rgba(30,34,38,0.6)', refl: collapse ? [] : [[800, 0, 50, '#ff9a40', 0.4]], seed: 41 });
    puddle(g, q, 1200, 1010, 200, 30, { far: 'rgba(110,118,126,0.5)', near: 'rgba(30,34,38,0.6)', refl: collapse ? [[1180, 0, 50, '#ffb030', 0.5]] : [[1160, 0, 50, '#ff9a40', 0.3]], seed: 42 });
    // 左：排水沟与落石注意的标志
    K.poly(g, [TN.x0 - 70, TN.road, TN.x0 - 60, TN.road, 240, H, 160, H]); fillP(g, '#101416');
    if (q.light >= 1) { g.beginPath(); g.moveTo(TN.x0 - 66, TN.road + 4); g.lineTo(200, H); strokeP(g, 'rgba(180,190,190,0.35)', 3); }
    rectP(g, 466, 560, 10, 300); fillP(g, '#8a8e90');
    K.poly(g, [471, 470, 530, 572, 412, 572]); fillP(g, '#d8d4c8'); K.poly(g, [471, 484, 518, 564, 424, 564]); fillP(g, '#e8c830');
    K.poly(g, [471, 470, 530, 572, 412, 572]); strokeP(g, '#c02a20', 6);
    if (q.model >= 1) { K.poly(g, [452, 556, 470, 520, 488, 540, 496, 556]); fillP(g, '#1a1a1a'); K.ellipse(g, 486, 516, 6, 5); fillP(g, '#1a1a1a'); }
    // ---- 右：护栏外的鹃川（比路面低，涨水翻着浊浪） ----
    g.save(); K.poly(g, [1380, 690, 1960, 650, 1960, 1100, 1780, 1100]); g.clip();
    riverField(g, q, 1360, 640, 620, 460, { mode: 'flood', seed: 12, far: '#55534a', near: '#2e281e' });
    if (q.light >= 1) haze(g, 1360, 640, 620, 120, '#8a929a', 0.45, 0);
    g.restore();
    g.beginPath(); smoothPath(g, [1380, 692, 1560, 676, 1760, 662, 1960, 650], false, true); strokeP(g, '#1a2018', 8);
    // 护岸（混凝土块）
    var rv = [1300, 700, 1384, 692, 1784, 1100, 1660, 1100];
    K.poly(g, rv); paint(g, q, K.lin(g, 1300, 0, 1780, 0, ['#4a4c48', '#3a3c38']), 'rock', 0.5, 60);
    if (q.model >= 1) { g.save(); K.poly(g, rv); g.clip(); g.beginPath(); for (i = 0; i < 12; i++) { var tt = Math.pow(i / 12, 1.5); g.moveTo(lerp(1300, 1660, tt), lerp(700, 1100, tt)); g.lineTo(lerp(1384, 1784, tt), lerp(692, 1100, tt)); } strokeP(g, 'rgba(20,22,20,0.5)', 2); g.restore(); }
    // 护栏（白色的波形钢板与立柱）
    var gr = function (t) { return [lerp(TN.x1 + 60, 1760, t), lerp(TN.road - 4, H - 10, t)]; };
    g.beginPath();
    for (i = 0; i <= 9; i++) { var tp = Math.pow(i / 9, 1.4), p0 = gr(tp), ph = lerp(46, 150, tp); g.moveTo(p0[0], p0[1]); g.lineTo(p0[0], p0[1] - ph); }
    strokeP(g, '#9a9c98', 6);
    var a0p = gr(0), a1p = gr(1);
    K.poly(g, [a0p[0], a0p[1] - 46, a1p[0], a1p[1] - 150, a1p[0], a1p[1] - 90, a0p[0], a0p[1] - 30]);
    fillP(g, K.lin(g, 0, a0p[1] - 46, 0, a1p[1] - 90, ['#c8cac4', '#e4e4de', '#9a9c96']));
    g.beginPath(); g.moveTo(a0p[0], a0p[1] - 38); g.lineTo(a1p[0], a1p[1] - 120); strokeP(g, 'rgba(90,92,88,0.6)', 3);
    if (collapse) {
      // 路障（黄黑斜纹）与警示灯、「通行止」牌
      var bx0 = 720, bx1 = 1200, byt = 760;
      rectP(g, bx0, byt, bx1 - bx0, 40); fillP(g, '#e8c020');
      g.save(); rectP(g, bx0, byt, bx1 - bx0, 40); g.clip(); g.beginPath(); for (i = 0; i < 20; i++) { g.moveTo(bx0 + i * 36, byt + 40); g.lineTo(bx0 + i * 36 + 18, byt + 40); g.lineTo(bx0 + i * 36 + 58, byt); g.lineTo(bx0 + i * 36 + 40, byt); g.closePath(); } fillP(g, '#141414'); g.restore();
      g.beginPath(); g.moveTo(bx0 + 30, byt + 40); g.lineTo(bx0 + 10, 860); g.moveTo(bx0 + 30, byt + 40); g.lineTo(bx0 + 50, 860); g.moveTo(bx1 - 30, byt + 40); g.lineTo(bx1 - 10, 860); g.moveTo(bx1 - 30, byt + 40); g.lineTo(bx1 - 50, 860); strokeP(g, '#d8d4c8', 6);
      var wl = [[bx0 + 30, byt - 16], [bx1 - 30, byt - 16]];
      for (i = 0; i < wl.length; i++) { rectP(g, wl[i][0] - 14, wl[i][1] - 6, 28, 22); fillP(g, '#1a1a1a'); K.ellipse(g, wl[i][0], wl[i][1] - 8, 16, 14); fillP(g, i ? '#ff3a20' : '#ffb020'); bulbGlow(g, q, wl[i][0], wl[i][1] - 8, 160, i ? '#ff3a20' : '#ffa020', 0.6); }
      rectP(g, 900, 676, 120, 84); fillP(g, '#f2f0ea'); rectP(g, 900, 676, 120, 84); strokeP(g, '#c02a20', 6);
      vtext(g, '通行止', 960, 692, 22, '#c02a20', { weight: 'bold' });
      // 漫上路面的泥流
      smoothPath(g, [TN.x0 - 30, TN.road - 6, 960, TN.road - 12, TN.x1 + 30, TN.road - 6, 1280, 900, 1160, 950, 980, 930, 800, 960, 640, 910], true); paint(g, q, 'rgba(78,58,38,0.92)', 'noise', 0.5, 80);
      if (q.light >= 1) { smoothPath(g, [700, 870, 960, 860, 1200, 880, 1100, 920, 900, 915], true); fillP(g, 'rgba(180,170,150,0.12)'); }
      if (q.light >= 1) K.pool(g, 960, 900, 400, 60, '#ffa020', 0.18);
    }
    finish(g, q, { vig: 0.4 });
  }

  DM.HDBG.def('tunnel', {
    outdoor: true,
    draw: function (g, q, v) { drawTunnel(g, q, v); },
    lights: function (v) {
      if (v === 'collapse') return [
        { x: 750, y: 744, r: 200, color: '#ffa020', i: 0.7, flicker: 0.9, kind: 'lamp' },
        { x: 1170, y: 744, r: 200, color: '#ff3a20', i: 0.7, flicker: 0.9, kind: 'lamp' }];
      return [
        { x: 960, y: 560, r: 320, color: '#ff9a3a', i: 0.45, flicker: 0.04, kind: 'lamp' },
        { x: 790, y: 390, r: 110, color: '#ffb060', i: 0.4, flicker: 0.02, kind: 'lamp' },
        { x: 1130, y: 390, r: 110, color: '#ffb060', i: 0.4, flicker: 0.02, kind: 'lamp' }];
    },
    key: { x: 0.1, color: '#c8ccd0', amb: '#343c40', rim: 0.35 }
  });

  /* =================================================================
   * 正门·前庭 front_gate：高大的红砖外墙横在眼前，正中是拱形的门洞与双开的铁栅门（右扇带小门）；
   * 铁栅后是砂石路与远处的管理栋（两层红砖、正中钟楼式山墙、「不归谷监狱酒店」的新招牌）；
   * 右边是门卫室（小窗、外墙上的灰色电话接线箱），左边是一棵巨大的老樟树。
   * clear：9 月 24 日早晨，台风过后的晴空。
   * ================================================================= */
  // 远处的砖造建筑立面：o = { x, y(屋檐), w, h(墙高), floors, win, lit, roof, clear }
  function farFacade(g, q, o) {
    var x = o.x, y = o.y, w = o.w, h = o.h, i, j, clear = o.clear;
    var bc = clear ? '#a04a34' : '#6e3426';
    rectP(g, x, y, w, h); paint(g, q, K.lin(g, 0, y, 0, y + h, [K.shade(bc, 0.08), K.shade(bc, -0.2)]), 'noise', 0.35, 48);
    if (q.model >= 1) { g.beginPath(); for (j = 1; j < h / 7; j++) { g.moveTo(x, y + j * 7); g.lineTo(x + w, y + j * 7); } strokeP(g, 'rgba(40,20,14,0.25)', 0.8); }
    // 白色的横带（明治砖造的石带）
    for (j = 0; j < o.floors; j++) { rectP(g, x, y + h * (j + 1) / o.floors - 6, w, 5); fillP(g, clear ? '#d8d0c0' : '#8a8478'); }
    var nw = o.win || 8, ww = w / nw * 0.42;
    for (j = 0; j < o.floors; j++) for (i = 0; i < nw; i++) {
      var wx = x + (i + 0.5) * w / nw - ww / 2, wy = y + h * j / o.floors + h / o.floors * 0.28, wh = h / o.floors * 0.5;
      g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, PI, 0); g.lineTo(wx + ww, wy + wh); g.closePath();
      var lit = !clear && ((i * 7 + j * 3) % 5 < (o.lit || 2));
      fillP(g, lit ? K.lin(g, 0, wy, 0, wy + wh, ['#ffd898', '#e0904a']) : clear ? K.lin(g, 0, wy, 0, wy + wh, ['#a8c0d8', '#3a4a5a']) : '#1c1e24');
      if (lit && q.light >= 1) K.glow(g, wx + ww / 2, wy + wh / 2, ww * 2.2, '#ffb060', 0.25);
    }
    // 屋顶（天然石板瓦）
    K.poly(g, [x - 10, y, x + w + 10, y, x + w - 30, y - 40, x + 30, y - 40]); fillP(g, clear ? '#4a5058' : '#2a2e34');
    if (o.roof !== false && q.model >= 1) { g.beginPath(); for (i = 1; i < 6; i++) { g.moveTo(x + 30 - 40 * (1 - i / 6) * 0.75 + 0, y - 40 * i / 6); g.lineTo(x + w - 30 + 40 * (i / 6) * 0.75, y - 40 * i / 6); } strokeP(g, 'rgba(0,0,0,0.25)', 1); }
  }
  function camphor(g, q, x, base, o) {
    o = o || {};
    var r = RNG(o.seed || 5), i, clear = o.clear, n = K.byModel(q, 50, 120, 240);
    var dk = clear ? '#24401e' : '#142016', md = clear ? '#3e6a2e' : '#1e3020', lt = clear ? '#86b052' : '#3a5232';
    // 树干与粗枝（往右上伸出，越过墙头）
    g.beginPath(); g.moveTo(x - 110, base + 10); g.quadraticCurveTo(x - 50, base - 60, x - 60, base - 260); g.quadraticCurveTo(x - 80, base - 420, x - 40, base - 560);
    g.lineTo(x + 50, base - 540); g.quadraticCurveTo(x + 40, base - 380, x + 60, base - 250); g.quadraticCurveTo(x + 70, base - 60, x + 160, base + 10); g.closePath();
    paint(g, q, K.lin(g, x - 100, 0, x + 120, 0, clear ? ['#7a6a58', '#5a4a3a', '#2a2018'] : ['#4a4038', '#2e261e', '#140e0a']), 'bark', 0.7, 60, 1, 2.5);
    g.beginPath(); g.moveTo(x - 30, base - 480); g.quadraticCurveTo(x + 160, base - 600, x + 300, base - 700); g.moveTo(x - 50, base - 400); g.quadraticCurveTo(x - 160, base - 560, x - 220, base - 640); g.moveTo(x + 10, base - 520); g.quadraticCurveTo(x + 60, base - 700, x + 40, base - 820);
    strokeP(g, clear ? '#4a3c30' : '#1e1812', 30);
    // 树冠：一团团圆润的叶簇（左上受光）
    var clumps = [];
    for (i = 0; i < n; i++) {
      var a = r.range(-PI, 0.2), d = Math.sqrt(r()) * 1, cx = x + 40 + Math.cos(a) * d * 430 * (a < -PI / 2 ? 0.9 : 1.15), cy = base - 640 + Math.sin(a) * d * 330 + r.range(-40, 120);
      clumps.push([cx, cy, r.range(36, 84) * (q.model >= 2 ? 1 : q.model === 1 ? 1.2 : 1.5)]);
    }
    clumps.sort(function (A, B) { return A[1] - B[1]; });
    for (i = 0; i < clumps.length; i++) {
      var c = clumps[i];
      K.ellipse(g, c[0], c[1], c[2], c[2] * 0.72); fillP(g, K.rad(g, c[0] - c[2] * 0.35, c[1] - c[2] * 0.4, c[2] * 0.1, c[2] * 1.1, [[0, lt], [0.5, md], [1, dk]]));
      if (q.model >= 2) { var rr2 = RNG(i * 7 + 3); g.beginPath(); for (var k = 0; k < 6; k++) { var lx = c[0] + rr2.range(-0.7, 0.4) * c[2], ly = c[1] + rr2.range(-0.6, 0.1) * c[2] * 0.7; g.moveTo(lx + 7, ly); ellArc(g, lx, ly, 7, 3.5, rr2() * 3, 0, TAU); } fillP(g, K.rgba(lt, 0.7)); }
    }
    if (q.light >= 1 && !clear) { // 湿叶上的反光
      g.beginPath(); for (i = 0; i < clumps.length; i += 2) { var cc = clumps[i]; g.moveTo(cc[0] - cc[2] * 0.6, cc[1] - cc[2] * 0.25); g.quadraticCurveTo(cc[0] - cc[2] * 0.3, cc[1] - cc[2] * 0.6, cc[0] + cc[2] * 0.1, cc[1] - cc[2] * 0.62); }
      strokeP(g, 'rgba(160,190,170,0.22)', 3);
    }
    // 根
    g.beginPath(); g.moveTo(x - 110, base + 10); g.quadraticCurveTo(x - 180, base + 20, x - 260, base + 30); g.lineTo(x - 250, base + 40); g.lineTo(x - 90, base + 34); g.moveTo(x + 150, base + 10); g.quadraticCurveTo(x + 230, base + 24, x + 320, base + 40); g.lineTo(x + 150, base + 40); g.closePath();
    fillP(g, clear ? '#4a3c30' : '#1e1812');
  }
  function drawFrontGate(g, q, v) {
    var i, r, clear = v === 'clear';
    var gx0 = 660, gx1 = 1100, gcx = 880, crown = 250, spring = 380, wallTop = 124, ground = 816;
    // 天空（墙头上方的一条）
    if (clear) skyField(g, q, { y: 0, h: 600, pal: SKY_CLEAR, cover: 0.3, gs: 0.5, gx: 0.2, gy: 0.1, gw: 0.35, seed: 61, sy: 2.4, lx: 0.06, ly: 0.1, hzk: 0.1 });
    else skyField(g, q, { y: 0, h: 600, gx: 0.5, gy: 0.2, gs: 0.3, cover: 0.78, slant: 0.5, seed: 62 });
    // 门洞里看到的前庭：天、远山、管理栋、砂石路
    g.save();
    g.beginPath(); g.moveTo(gx0, ground); g.lineTo(gx0, spring); g.arc(gcx, spring, (gx1 - gx0) / 2, PI, 0); g.lineTo(gx1, ground); g.closePath(); g.clip();
    var m = mount(g, q, { base: 520, h: 120, amp: 20, seed: 63, color: clear ? '#3a5a48' : '#1e2a24', top: clear ? '#6a8a8a' : '#3a4642', waves: 1.1 });
    cedarRidge(g, q, m, { h: 22, color: clear ? '#2a4434' : '#18221c', seed: 64, rows: 1 });
    if (!clear) mistBand(g, q, 470, 80, '#8a949a', 0.3, 65);
    K.poly(g, [gx0, 520, gx1, 520, gx1, ground, gx0, ground]); fillP(g, clear ? '#3e5a30' : '#1c2a1e');
    farFacade(g, q, { x: 760, y: 340, w: 400, h: 182, floors: 2, win: 9, lit: 2, clear: clear });
    // 正中的钟楼式山墙
    rectP(g, 900, 300, 120, 222); paint(g, q, clear ? '#a8523a' : '#743828', 'noise', 0.35, 48);
    K.poly(g, [890, 302, 1030, 302, 960, 250]); fillP(g, clear ? '#4a5058' : '#2a2e34');
    K.ellipse(g, 960, 318, 18, 18); fillP(g, clear ? '#f4f0e4' : '#c8c4b4'); g.beginPath(); g.moveTo(960, 318); g.lineTo(960, 306); g.moveTo(960, 318); g.lineTo(968, 322); strokeP(g, '#1a1a1a', 2);
    rectP(g, 914, 352, 92, 22); fillP(g, '#f0ece0'); sign(g, '不归谷监狱酒店', 960, 363, 12, '#3a1a14', { weight: 'bold' });
    rectP(g, 938, 470, 44, 52); fillP(g, clear ? '#3a2a20' : '#ffc878');
    if (!clear && q.light >= 1) K.glow(g, 960, 490, 70, '#ffb060', 0.35);
    // 砂石路（向远处收窄）
    K.poly(g, [930, 524, 990, 524, gx1 + 60, ground, gx0 - 60, ground]); paint(g, q, K.lin(g, 0, 524, 0, ground, clear ? ['#a89c88', '#8a7e6a'] : ['#5a5650', '#3e3a36']), 'fine', 0.5, 36, 1, 0.5);
    if (!clear) { puddle(g, q, 900, 700, 70, 12, { far: 'rgba(150,160,170,0.5)', near: 'rgba(60,64,70,0.5)', seed: 66 }); }
    else puddle(g, q, 900, 700, 70, 12, { far: 'rgba(200,226,246,0.7)', near: 'rgba(100,140,180,0.5)', seed: 66, ripples: false });
    if (!clear) mistBand(g, q, 540, 60, '#8a949a', 0.25, 67);
    g.restore();
    // ---- 外墙 ----
    var wallP = [-20, wallTop, W + 20, wallTop, W + 20, ground, -20, ground];
    var wl = clear ? { col: '#9a4632', dk: '#6a2c1e', lt: '#b85a40', mortar: '#7a6a60' } : { col: '#6e3226', dk: '#401a12', lt: '#82402e', mortar: '#2e2420' };
    g.save();
    g.beginPath(); g.rect(-20, wallTop, W + 40, ground - wallTop);
    g.moveTo(gx0, ground); g.lineTo(gx1, ground); g.lineTo(gx1, spring); g.arc(gcx, spring, (gx1 - gx0) / 2, 0, PI, true); g.closePath();
    g.clip('evenodd');
    bricks(g, q, { xn: -20, yn0: wallTop, yn1: ground, xf: W + 20, yf0: wallTop, yf1: ground, nx: 46, ny: 30, seed: 71, wet: clear ? 0.25 : 0.8, col: wl.col, dk: wl.dk, lt: wl.lt, mortar: wl.mortar, vary: 0.75 });
    if (clear && q.light >= 1) { rectP(g, -20, wallTop, W + 40, ground - wallTop); fillP(g, K.lin(g, 0, 0, W, 0, ['rgba(255,230,190,0.14)', 'rgba(255,230,190,0.03)', 'rgba(0,0,0,0.14)'])); }
    if (!clear && q.light >= 1) {
      rectP(g, -20, wallTop, W + 40, ground - wallTop); fillP(g, K.lin(g, 0, wallTop, 0, ground, ['rgba(10,12,20,0.35)', 'rgba(10,12,20,0.1)', 'rgba(10,12,20,0.3)']));
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(630, 140); g.scale(1, 1.6); K.blob(g, 0, 0, 220, '#ffa850', 0.2); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(1158, 140); g.scale(1, 1.6); K.blob(g, 0, 0, 220, '#ffa850', 0.2); g.restore();
    }
    g.restore();
    coping(g, q, -20, wallTop, W + 20, wallTop, 22, { top: clear ? '#b4b0a8' : '#6a6864', col: clear ? '#7a7670' : '#3a3836' });
    // 门洞的拱圈（白色的石边）
    var R0 = (gx1 - gx0) / 2;
    g.beginPath(); g.arc(gcx, spring, R0 + 28, PI, 0); g.lineTo(gx1 + 28, ground); g.lineTo(gx1, ground); g.lineTo(gx1, spring); g.arc(gcx, spring, R0, 0, PI, true); g.lineTo(gx0, ground); g.lineTo(gx0 - 28, ground); g.closePath();
    paint(g, q, clear ? '#d8d0c0' : '#8a857a', 'rock', 0.45, 48);
    if (q.model >= 1) { g.beginPath(); for (i = 0; i <= 12; i++) { var aa = PI + i / 12 * PI; g.moveTo(gcx + Math.cos(aa) * R0, spring + Math.sin(aa) * R0); g.lineTo(gcx + Math.cos(aa) * (R0 + 28), spring + Math.sin(aa) * (R0 + 28)); } strokeP(g, 'rgba(40,36,30,0.6)', 2); }
    rectP(g, gcx - 24, spring - R0 - 36, 48, 50); paint(g, q, clear ? '#e4dccc' : '#9a958a', 'rock', 0.45, 48); void crown;
    // 门柱（高出墙头）与门灯
    var piers = [[gx0 - 88, gx0 - 28], [gx1 + 28, gx1 + 88]];
    for (i = 0; i < 2; i++) {
      var p0 = piers[i][0], p1 = piers[i][1];
      bricks(g, q, { xn: p0, yn0: 70, yn1: ground, xf: p1, yf0: 70, yf1: ground, nx: 2, ny: 34, seed: 80 + i, wet: clear ? 0.25 : 0.85, col: wl.col, dk: wl.dk, lt: wl.lt, mortar: wl.mortar, vary: 0.7 });
      if (q.light >= 1) { rectP(g, p0, 70, p1 - p0, ground - 70); fillP(g, K.lin(g, p0, 0, p1, 0, clear ? ['rgba(255,240,210,0.2)', 'rgba(0,0,0,0.25)'] : ['rgba(150,170,190,0.08)', 'rgba(0,0,0,0.4)'])); K.ao(g, p0 - 20, wallTop, 20, ground - wallTop, 20, 0.35, 'r'); }
      K.poly(g, [p0 - 12, 70, p1 + 12, 70, p1 + 12, 52, p0 - 12, 52]); paint(g, q, clear ? '#c8c2b4' : '#6a6864', 'rock', 0.4, 48);
      var lx = (p0 + p1) / 2;
      rectP(g, lx - 4, 22, 8, 30); fillP(g, '#141416');
      K.poly(g, [lx - 18, 20, lx + 18, 20, lx + 22, -24, lx - 22, -24]); fillP(g, clear ? '#c8d0d8' : K.lin(g, 0, -24, 0, 20, ['#ffe6b0', '#ffaa58']));
      K.poly(g, [lx - 18, 20, lx + 18, 20, lx + 22, -24, lx - 22, -24]); strokeP(g, '#141416', 3);
      if (!clear) bulbGlow(g, q, lx, 0, 130, '#ffb060', 0.45);
    }
    // 旧门牌（左门柱上的竖木牌）
    rectP(g, gx1 + 36, 300, 44, 240); paint(g, q, K.lin(g, 0, 300, 0, 540, clear ? ['#cdbf9e', '#a89a7a'] : ['#7a6c54', '#4e4434']), 'wood', 0.5, 60);
    if (q.light >= 1) K.contact(g, gx1 + 58, 542, 26, 4, 0.4);
    vtext(g, '不归谷监狱', gx1 + 58, 330, 34, clear ? '#2a1a10' : '#16100a', { weight: 'bold' });
    // ---- 铁栅门（双开，右扇带小门） ----
    var bars = function (x0, x1, top) {
      g.beginPath(); for (var bx = x0 + 12; bx < x1 - 4; bx += 26) { g.moveTo(bx, ground); g.lineTo(bx, top(bx) + 18); } strokeP(g, clear ? '#2a3230' : '#0e1012', 7);
      g.beginPath(); for (bx = x0 + 12; bx < x1 - 4; bx += 26) { g.moveTo(bx - 6, top(bx) + 20); g.lineTo(bx, top(bx)); g.lineTo(bx + 6, top(bx) + 20); } fillP(g, clear ? '#2a3230' : '#0e1012');
      if (q.light >= 1) { g.beginPath(); for (bx = x0 + 12; bx < x1 - 4; bx += 26) { g.moveTo(bx - 2.5, top(bx) + 24); g.lineTo(bx - 2.5, ground - 30); } strokeP(g, clear ? 'rgba(255,250,230,0.35)' : 'rgba(170,186,206,0.18)', 1.5); }
    };
    var gtop = function (bx) { var dx = Math.abs(bx - gcx) / R0; return spring + 30 - Math.sqrt(Math.max(0, 1 - dx * dx)) * 0 + dx * dx * 40; };
    bars(gx0, gcx - 2, gtop); bars(gcx + 2, gx1, gtop);
    g.beginPath(); g.moveTo(gx0, 470); g.lineTo(gx1, 470); g.moveTo(gx0, 500); g.lineTo(gx1, 500); g.moveTo(gx0, 770); g.lineTo(gx1, 770); g.moveTo(gcx, 440); g.lineTo(gcx, ground); strokeP(g, clear ? '#2a3230' : '#0e1012', 10);
    if (q.model >= 1) { g.beginPath(); for (var rx2 = gx0 + 25; rx2 < gx1; rx2 += 26) { g.moveTo(rx2 + 9, 485); g.arc(rx2, 485, 9, 0, TAU); } strokeP(g, clear ? '#2a3230' : '#0e1012', 3); }
    // 小门（右扇）
    rectP(g, 960, 560, 90, ground - 560); strokeP(g, clear ? '#2a3230' : '#0e1012', 8);
    rectP(g, 1036, 680, 10, 26); fillP(g, clear ? '#8a7a50' : '#3a3020');
    // 锈
    if (q.model >= 1) { r = RNG(83); for (i = 0; i < K.byModel(q, 0, 10, 20); i++) K.blob(g, r.range(gx0, gx1), r.range(470, ground), r.range(6, 16), '#8a4a2a', 0.35); }
    // ---- 门卫室（墙前，右） ----
    var hx0 = 1280, hx1 = 1770, hTop = 400, hb = ground + 8;
    bricks(g, q, { xn: hx0, yn0: hTop, yn1: hb, xf: hx0 - 34, yf0: hTop + 14, yf1: hb - 18, nx: 2, ny: 16, seed: 92, wet: clear ? 0.25 : 0.8, col: wl.col, dk: wl.dk, lt: wl.lt, mortar: wl.mortar, vary: 0.7, light: 'rgba(0,0,0,0.4)' });
    if (q.light >= 1) K.ao(g, hx0 - 120, wallTop, 86, ground - wallTop, 80, clear ? 0.25 : 0.35, 'r');
    bricks(g, q, { xn: hx0, yn0: hTop, yn1: hb, xf: hx1, yf0: hTop, yf1: hb, nx: 14, ny: 16, seed: 91, wet: clear ? 0.25 : 0.8, col: wl.col, dk: wl.dk, lt: wl.lt, mortar: wl.mortar, vary: 0.7 });
    if (q.light >= 1) K.ao(g, hx0, hTop, hx1 - hx0, hb - hTop, 30, 0.35, 'tl');
    // 瓦屋顶
    K.poly(g, [hx0 - 40, hTop + 4, hx1 + 40, hTop + 4, hx1 + 10, hTop - 70, hx0 - 10, hTop - 70]); fillP(g, K.lin(g, 0, hTop - 70, 0, hTop, clear ? ['#5a626c', '#3a4048'] : ['#2a2e34', '#1a1c20']));
    if (q.model >= 1) { g.beginPath(); for (i = 0; i < 40; i++) { var tx = lerp(hx0 - 30, hx1 + 30, i / 39); g.moveTo(tx, hTop + 2); g.lineTo(lerp(hx0 - 10, hx1 + 10, i / 39), hTop - 68); } strokeP(g, 'rgba(0,0,0,0.3)', 2); }
    rectP(g, hx0 - 40, hTop, hx1 - hx0 + 80, 8); fillP(g, '#141416');
    // 接待小窗（玻璃拉窗与小台）
    var wx0 = 1330, wy0 = 520;
    rectP(g, wx0 - 10, wy0 - 10, 180, 140); fillP(g, '#d8d4c8');
    rectP(g, wx0, wy0, 160, 120); fillP(g, clear ? K.lin(g, 0, wy0, 0, wy0 + 120, ['#b8cee0', '#5a6a7a']) : K.lin(g, 0, wy0, 0, wy0 + 120, ['#ffe0a8', '#d89048']));
    g.beginPath(); g.moveTo(wx0 + 80, wy0); g.lineTo(wx0 + 80, wy0 + 120); g.moveTo(wx0, wy0 + 60); g.lineTo(wx0 + 160, wy0 + 60); strokeP(g, '#5a4a38', 5);
    rectP(g, wx0 - 20, wy0 + 120, 200, 14); paint(g, q, '#8a8478', 'rock', 0.4, 48);
    if (!clear && q.light >= 1) { K.glow(g, wx0 + 80, wy0 + 60, 200, '#ffb060', 0.3); K.pool(g, wx0 + 80, ground + 60, 200, 30, '#ffb060', 0.18); }
    // 门（窄的木门）
    rectP(g, 1530, 500, 80, hb - 500); paint(g, q, K.lin(g, 0, 500, 0, hb, clear ? ['#6a5240', '#4a3828'] : ['#3a2c20', '#20180e']), 'wood', 0.5, 50, 1, 2);
    K.ellipse(g, 1596, 660, 5, 5); fillP(g, '#c8a860');
    // 灰色的电话接线箱（门卫室外墙右侧）与引进来的电话线
    var jx = 1648, jy = 524;
    K.panel(g, q, jx, jy, 96, 150, { fill: clear ? '#9aa0a2' : '#5a6062', tex: ['metal', { c1: clear ? '#7a8082' : '#3a4042', c2: clear ? '#b8bec0' : '#70787a', seed: 17 }, 96], bevel: 4, radius: 3, ao: 10 });
    rectP(g, jx + 8, jy + 12, 80, 4); fillP(g, 'rgba(0,0,0,0.3)');
    K.ellipse(g, jx + 80, jy + 80, 4, 4); fillP(g, '#2a2a2a');
    if (q.model >= 1) { rectP(g, jx + 30, jy + 30, 36, 20); fillP(g, '#e8e2c8'); sign(g, '电话', jx + 48, jy + 40, 11, '#2a2a2a'); }
    if (q.light >= 1) K.contact(g, jx + 48, jy + 156, 60, 6, 0.3);
    g.beginPath(); g.moveTo(jx + 30, jy); g.quadraticCurveTo(jx + 20, jy - 120, jx - 40, wallTop + 30); g.lineTo(jx - 60, wallTop - 20); g.moveTo(jx + 60, jy); g.quadraticCurveTo(jx + 70, jy - 160, jx + 140, wallTop + 10); g.lineTo(jx + 180, wallTop - 30); strokeP(g, '#141414', 3);
    // ---- 老樟树（左） ----
    camphor(g, q, 250, 890, { seed: 5, clear: clear });
    // ---- 前景：砂石地（湿）、轮辙与水洼 ----
    var gr = [-20, ground, W + 20, ground, W + 20, H, -20, H];
    K.poly(g, gr); paint(g, q, K.lin(g, 0, ground, 0, H, clear ? ['#a29682', '#7e7260'] : ['#4a4640', '#2e2b28']), 'rock', 0.55, 50, 1, 0.6);
    if (q.light >= 1) { K.ao(g, -20, ground, W + 40, 40, 30, 0.4, 't'); }
    if (q.model >= 1) { // 碎石粒
      r = RNG(93); g.beginPath();
      for (i = 0; i < K.byModel(q, 0, 300, 700); i++) { var sx = r() * W, sy = ground + Math.pow(r(), 0.8) * (H - ground), sr = (1 + (sy - ground) / 80) * r.range(0.6, 1.4); g.moveTo(sx + sr, sy); ellArc(g, sx, sy, sr, sr * 0.6, 0, 0, TAU); }
      fillP(g, clear ? 'rgba(220,212,196,0.6)' : 'rgba(140,136,128,0.5)');
    }
    g.beginPath(); g.moveTo(780, ground); g.quadraticCurveTo(700, 950, 560, H); g.moveTo(980, ground); g.quadraticCurveTo(1060, 950, 1200, H); strokeP(g, clear ? 'rgba(90,76,60,0.16)' : 'rgba(10,10,10,0.18)', 34);
    if (clear) {
      puddle(g, q, 660, 980, 180, 30, { far: 'rgba(170,206,236,0.85)', near: 'rgba(90,140,190,0.75)', seed: 94, ripples: false, edge: 'rgba(255,255,255,0.4)' });
      puddle(g, q, 1240, 1030, 240, 34, { far: 'rgba(170,206,236,0.85)', near: 'rgba(90,140,190,0.75)', seed: 95, ripples: false, edge: 'rgba(255,255,255,0.4)', refl: [[1240, 0, 60, '#ffffff', 0.3]] });
    } else {
      puddle(g, q, 660, 980, 180, 30, { far: 'rgba(110,118,126,0.55)', near: 'rgba(30,32,36,0.6)', seed: 94, refl: [[gx0 - 58, 0, 40, '#ffb060', 0.35]] });
      puddle(g, q, 1240, 1030, 240, 34, { far: 'rgba(110,118,126,0.55)', near: 'rgba(30,32,36,0.6)', seed: 95, refl: [[1410, 0, 60, '#ffb060', 0.35], [gx1 + 58, 0, 40, '#ffb060', 0.3]] });
    }
    if (clear) {
      // 晨光：左上方的斜光与墙脚的长影；空中两只鸟
      if (q.light >= 2) K.shaft(g, [0, 0, 500, 0, 1300, H, 600, H], '#fff4d8', 0.08, 0, 0, 900, H);
      if (q.model >= 1) { g.beginPath(); g.moveTo(1300, 60); g.quadraticCurveTo(1312, 50, 1322, 60); g.quadraticCurveTo(1332, 50, 1344, 60); g.moveTo(1400, 90); g.quadraticCurveTo(1408, 83, 1416, 90); g.quadraticCurveTo(1424, 83, 1432, 90); strokeP(g, '#2a3038', 3); }
      finish(g, q, { vig: 0.2 });
    } else finish(g, q, { vig: 0.38 });
  }

  DM.HDBG.def('front_gate', {
    outdoor: true,
    draw: function (g, q, v) { drawFrontGate(g, q, v); },
    lights: function (v) {
      if (v === 'clear') return [];
      return [
        { x: 630, y: 0, r: 160, color: '#ffb060', i: 0.45, flicker: 0.05, kind: 'lamp' },
        { x: 1158, y: 0, r: 160, color: '#ffb060', i: 0.45, flicker: 0.05, kind: 'lamp' },
        { x: 1410, y: 580, r: 200, color: '#ffc070', i: 0.35, flicker: 0.02, kind: 'window' }];
    },
    key: function (v) { return v === 'clear' ? { x: -0.6, color: '#fff2dc', amb: '#6a7a90', rim: 0.4 } : { x: 0, color: '#c4c8cc', amb: '#3a3e44', rim: 0.3 }; }
  });

  /* =================================================================
   * 中庭 courtyard：五舍之间扇形的中庭。正面远处是刑场的内墙与院门（铁门），墙头上露出刑场的屋顶；
   * 左边是管理栋（食堂的窗亮着），右边是舍房（两层、铁栅小窗）；碎石与泥地上雨水横流，
   * 中间一条石板路通向院门；地上有排水沟的铁格栅，右下是五舍半地下的采光井格栅（落叶网）。
   * flood：第三章的暴雨，中庭成了一片浅湖，排水沟被落叶堵死，水往采光井那边流。
   * ================================================================= */
  // 透视墙面上的窗：wall = bricks() 的返回值；u0,u1 横向、v0,v1 纵向
  function wallQuad(wall, u0, v0, u1, v1) { var a = wall.P(u0, v0), b = wall.P(u1, v0), c = wall.P(u1, v1), d = wall.P(u0, v1); return [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]]; }
  function barWindow(g, q, wall, u0, v0, u1, v1, o) {
    o = o || {};
    var fr = wallQuad(wall, u0 - 0.006, v0 - 0.02, u1 + 0.006, v1 + 0.03);
    K.poly(g, fr); fillP(g, o.sill || '#8a857a');
    var gl = wallQuad(wall, u0, v0, u1, v1);
    K.poly(g, gl); fillP(g, o.lit ? K.lin(g, 0, gl[1], 0, gl[7], ['#ffd898', '#d88848']) : (o.glass || '#14161a'));
    if (o.lit && q.light >= 1) K.glow(g, (gl[0] + gl[2]) / 2, (gl[1] + gl[7]) / 2, Math.abs(gl[2] - gl[0]) * 2.4 + 20, '#ffb060', 0.3);
    var nb = o.bars || 4; g.beginPath();
    for (var i = 1; i < nb; i++) { var t = i / nb, p0 = wall.P(lerp(u0, u1, t), v0), p1 = wall.P(lerp(u0, u1, t), v1); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); }
    if (o.cross) { var c0 = wall.P(u0, (v0 + v1) / 2), c1 = wall.P(u1, (v0 + v1) / 2); g.moveTo(c0[0], c0[1]); g.lineTo(c1[0], c1[1]); }
    strokeP(g, o.barCol || '#141414', Math.max(1.5, Math.abs(gl[2] - gl[0]) * 0.06));
  }
  function grate(g, q, pts, nx, col, w) { // 四边形格栅
    K.poly(g, pts); fillP(g, '#08090a');
    g.beginPath();
    for (var i = 0; i <= nx; i++) { var t = i / nx; g.moveTo(lerp(pts[0], pts[2], t), lerp(pts[1], pts[3], t)); g.lineTo(lerp(pts[6], pts[4], t), lerp(pts[7], pts[5], t)); }
    strokeP(g, col || '#3a3c3e', w || 4);
    K.poly(g, pts); strokeP(g, col || '#3a3c3e', (w || 4) * 1.6);
  }
  function drawCourtyard(g, q, v) {
    var i, j, r, flood = v === 'flood', HZ = 560;
    skyField(g, q, { y: 0, h: 620, gx: 0.45, gy: 0.25, gs: flood ? 0.15 : 0.3, cover: flood ? 0.9 : 0.78, slant: 0.6, seed: flood ? 72 : 71, cd: flood ? '#181c22' : undefined });
    rainVeil(g, q, 0, 60, W, 520, flood ? 0.1 : 0.06, 73, 0.35);
    // 远处的山
    var m = mount(g, q, { base: 420, h: 140, amp: 26, seed: 74, color: '#1e2824', top: '#36423e', waves: 1.4 });
    cedarRidge(g, q, m, { h: 26, color: '#17201b', seed: 75, rows: 1 });
    mistBand(g, q, 380, 120, '#7a868c', 0.4, 76);
    // 刑场的屋顶（墙头后面）
    K.poly(g, [740, 250, 1180, 250, 1120, 186, 800, 186]); fillP(g, K.lin(g, 0, 186, 0, 250, ['#3a3e44', '#24272c']));
    rectP(g, 780, 230, 360, 30); fillP(g, '#3a2420');
    rectP(g, 1100, 140, 30, 60); fillP(g, '#2e2a28');
    // 内墙
    var iw = bricks(g, q, { xn: 470, yn0: 236, yn1: HZ, xf: 1450, yf0: 236, yf1: HZ, nx: 34, ny: 16, seed: 77, wet: 0.85, col: '#6a3024', dk: '#3e1a12', lt: '#7e3c2c', mortar: '#2a201c', vary: 0.7 });
    void iw;
    coping(g, q, 460, 236, 1460, 236, 14, { top: '#5a5856', col: '#2e2c2a' });
    if (q.light >= 1) { rectP(g, 470, 236, 980, HZ - 236); fillP(g, 'rgba(14,16,24,0.25)'); }
    // 院门：两扇铁门（铆钉、窥视小窗）与门框
    var dx0 = 844, dx1 = 1076, dy0 = 322;
    rectP(g, dx0 - 16, dy0 - 16, dx1 - dx0 + 32, HZ - dy0 + 16); paint(g, q, '#6a6660', 'rock', 0.4, 48);
    for (i = 0; i < 2; i++) {
      var x0 = i ? (dx0 + dx1) / 2 + 2 : dx0, x1 = i ? dx1 : (dx0 + dx1) / 2 - 2;
      rectP(g, x0, dy0, x1 - x0, HZ - dy0); paint(g, q, K.lin(g, x0, 0, x1, 0, ['#2e3a36', '#1e2826']), 'metal', 0.4, 60);
      if (q.model >= 1) { g.beginPath(); for (j = 0; j < 7; j++) { var ry = dy0 + 16 + j * 34; for (var k = 0; k < 4; k++) { var rx = x0 + 14 + k * (x1 - x0 - 28) / 3; g.moveTo(rx + 2.5, ry); g.arc(rx, ry, 2.5, 0, TAU); } } fillP(g, 'rgba(150,160,150,0.4)'); }
      rectP(g, x0 + 6, dy0 + 6, x1 - x0 - 12, 3); fillP(g, 'rgba(200,210,200,0.15)');
    }
    rectP(g, 940, 380, 40, 24); fillP(g, '#08090a'); g.beginPath(); g.moveTo(950, 380); g.lineTo(950, 404); g.moveTo(960, 380); g.lineTo(960, 404); g.moveTo(970, 380); g.lineTo(970, 404); strokeP(g, '#2a2a2a', 2);
    rectP(g, 950, 450, 30, 16); fillP(g, '#3a3428'); // 门闩与锁
    var gl0 = wallLamp(g, q, 930, 296, 1.1, true); bulbGlow(g, q, gl0[0], gl0[1], 120, '#ffc070', 0.45);
    if (q.light >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.translate(960, 380); g.scale(1, 1.4); K.blob(g, 0, 0, 120, '#ffa850', 0.18); g.restore(); }
    if (q.model >= 1) { r = RNG(78); for (i = 0; i < K.byModel(q, 0, 8, 14); i++) K.blob(g, r.range(dx0, dx1), r.range(dy0, HZ), r.range(6, 14), '#7a3a1a', 0.4); }
    // ---- 左：管理栋（食堂的窗亮着） ----
    var aw = bricks(g, q, { xn: -20, yn0: -40, yn1: 820, xf: 470, yf0: 150, yf1: HZ + 6, nx: 16, ny: 40, seed: 79, wet: 0.8, col: '#6a3024', dk: '#3e1a12', lt: '#82402e', mortar: '#2a201c', vary: 0.7, light: 'rgba(0,0,0,0.15)' });
    var wins = [[0.04, 0.2], [0.42, 0.56], [0.72, 0.82]];
    for (i = 0; i < wins.length; i++) {
      barWindow(g, q, aw, wins[i][0], 0.30, wins[i][1], 0.56, { lit: true, bars: 0, cross: true, sill: '#8a8478' });
      var c = aw.P((wins[i][0] + wins[i][1]) / 2, 0.43), wv = Math.abs(aw.P(wins[i][1], 0.43)[0] - aw.P(wins[i][0], 0.43)[0]);
      g.beginPath(); g.moveTo(c[0], aw.P((wins[i][0] + wins[i][1]) / 2, 0.30)[1]); g.lineTo(c[0], aw.P((wins[i][0] + wins[i][1]) / 2, 0.56)[1]); strokeP(g, '#5a4a38', Math.max(2, wv * 0.05));
      if (q.light >= 1) { var fp = aw.P((wins[i][0] + wins[i][1]) / 2, 1); K.pool(g, fp[0] + wv * 0.8, fp[1] + 60 * (1 - i * 0.3), wv * 1.6, 30 * (1 - i * 0.25), '#ffb060', 0.25); }
    }
    for (i = 0; i < wins.length; i++) barWindow(g, q, aw, wins[i][0] + 0.02, 0.06, wins[i][1] - 0.02, 0.2, { bars: 0, cross: true });
    // 檐口与雨水管
    var e0 = aw.P(0, 0), e1 = aw.P(1, 0); K.poly(g, [e0[0], e0[1] - 30, e1[0], e1[1] - 8, e1[0], e1[1] + 4, e0[0], e0[1] + 10]); fillP(g, '#2a2c30');
    var dp0 = aw.P(0.33, 0.02), dp1 = aw.P(0.33, 1); g.beginPath(); g.moveTo(dp0[0], dp0[1]); g.lineTo(dp1[0], dp1[1]); strokeP(g, '#2e3236', 12);
    if (q.light >= 1) { g.beginPath(); g.moveTo(dp0[0] - 3, dp0[1]); g.lineTo(dp1[0] - 3, dp1[1]); strokeP(g, 'rgba(180,190,200,0.3)', 2); }
    // ---- 右：舍房（两层，铁栅小窗） ----
    var ww = bricks(g, q, { xn: 1980, yn0: 20, yn1: 800, xf: 1450, yf0: 170, yf1: HZ + 6, nx: 20, ny: 34, seed: 81, wet: 0.85, col: '#6a3024', dk: '#3e1a12', lt: '#82402e', mortar: '#2a201c', vary: 0.7, light: 'rgba(0,0,0,0.28)' });
    for (i = 0; i < 6; i++) { var u0 = 0.06 + i * 0.155; barWindow(g, q, ww, u0, 0.14, u0 + 0.06, 0.3, { bars: 4 }); barWindow(g, q, ww, u0, 0.52, u0 + 0.06, 0.68, { bars: 4 }); }
    var f0 = ww.P(0, 0), f1 = ww.P(1, 0); K.poly(g, [f0[0], f0[1] - 40, f1[0], f1[1] - 10, f1[0], f1[1] + 4, f0[0], f0[1] + 12]); fillP(g, '#26282c');
    var bandA = ww.P(0, 0.44), bandB = ww.P(1, 0.44), bandC = ww.P(1, 0.465), bandD = ww.P(0, 0.465); K.poly(g, [bandA[0], bandA[1], bandB[0], bandB[1], bandC[0], bandC[1], bandD[0], bandD[1]]); fillP(g, '#8a8478');
    // ---- 地面 ----
    var gnd = [-20, HZ, W + 20, HZ, W + 20, H, -20, H];
    K.poly(g, gnd); paint(g, q, K.lin(g, 0, HZ, 0, H, ['#3e3a34', '#2e2a26', '#24211e']), 'rock', 0.5, 70, 1, 0.55);
    if (q.light >= 1) { K.ao(g, -20, HZ, W + 40, 30, 24, 0.35, 't'); }
    if (q.model >= 1) { r = RNG(84); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 90, 180); i++) { var wx2 = r() * W, wy2 = HZ + 4 + Math.pow(r(), 1.6) * 60, wl2 = r.range(4, 12); if (r() < 0.4) { wy2 = HZ + r() * (H - HZ); wl2 *= 1 + (wy2 - HZ) / 200; } g.moveTo(wx2, wy2); g.lineTo(wx2 + r.range(-3, 3), wy2 - wl2); } strokeP(g, 'rgba(70,90,60,0.6)', 1.6); }
    // 石板路（向院门收窄）
    var path = function (t) { return [lerp(918, 700, t), lerp(1002, 1220, t), lerp(HZ, H, t)]; };
    var pp0 = path(0), pp1 = path(1);
    K.poly(g, [pp0[0], pp0[2], pp0[1], pp0[2], pp1[1], pp1[2], pp1[0], pp1[2]]); paint(g, q, K.lin(g, 0, HZ, 0, H, ['#6a6660', '#58544e']), 'rock', 0.5, 60);
    g.beginPath();
    for (i = 1; i < 14; i++) { var t = Math.pow(i / 14, 1.6), p = path(t); g.moveTo(p[0], p[2]); g.lineTo(p[1], p[2]); }
    for (i = 0; i < 14; i++) { var ta = Math.pow(i / 14, 1.6), tb = Math.pow((i + 1) / 14, 1.6), pa = path(ta), pb = path(tb), off = i % 2 ? 0.5 : 0.33; g.moveTo(lerp(pa[0], pa[1], off), pa[2]); g.lineTo(lerp(pb[0], pb[1], off), pb[2]); }
    strokeP(g, 'rgba(20,18,16,0.6)', 2.5);
    // 排水沟（铁格栅）
    var dr = [240, 812, 1040, 806, 1046, 850, 236, 858];
    grate(g, q, dr, K.byModel(q, 30, 50, 70), '#3e4042', 3);
    // 采光井（略低于地面的格栅，罩着落叶网）
    var lw = [1452, 806, 1676, 800, 1700, 916, 1440, 924];
    K.poly(g, [1436, 796, 1692, 790, 1716, 930, 1424, 938]); paint(g, q, '#7a7670', 'rock', 0.4, 48);
    grate(g, q, lw, 8, '#2e3032', 5);
    g.beginPath(); for (i = 1; i < 6; i++) { g.moveTo(lerp(1452, 1440, i / 6), lerp(806, 924, i / 6)); g.lineTo(lerp(1676, 1700, i / 6), lerp(800, 916, i / 6)); } strokeP(g, '#2e3032', 3);
    if (q.model >= 1) { g.save(); K.poly(g, lw); g.clip(); g.beginPath(); for (i = 0; i < 40; i++) { g.moveTo(1430 + i * 8, 790); g.lineTo(1430 + i * 8 - 60, 940); g.moveTo(1430 + i * 8, 790); g.lineTo(1430 + i * 8 + 60, 940); } strokeP(g, 'rgba(160,170,160,0.35)', 1); g.restore(); }
    r = RNG(83);
    for (i = 0; i < K.byModel(q, 4, 10, 18); i++) { K.ellipse(g, r.range(1460, 1680), r.range(812, 912), r.range(6, 12), r.range(3, 6), r() * 3); fillP(g, r() < 0.5 ? '#6a5a2a' : '#4a3a1e'); }
    if (!flood) {
      // 雨水在泥地上横流的细沟与水洼
      r = RNG(85);
      if (q.model >= 1) { g.beginPath(); for (i = 0; i < K.byModel(q, 0, 8, 14); i++) { var sx = r.range(0, W), sy = r.range(HZ + 40, H); smoothPath(g, [sx, sy, sx + r.range(40, 120), sy + r.range(-10, 20), sx + r.range(140, 260), sy + r.range(0, 40)], false, true); } strokeP(g, 'rgba(150,160,170,0.25)', 4); }
      puddle(g, q, 420, 950, 220, 36, { far: 'rgba(120,130,140,0.55)', near: 'rgba(40,42,46,0.6)', seed: 86, refl: [[300, 0, 60, '#ffb060', 0.35]] });
      puddle(g, q, 1330, 1010, 200, 30, { far: 'rgba(120,130,140,0.55)', near: 'rgba(40,42,46,0.6)', seed: 87 });
      puddle(g, q, 640, 700, 110, 16, { far: 'rgba(120,130,140,0.55)', near: 'rgba(40,42,46,0.6)', seed: 88 });
      puddle(g, q, 1240, 640, 90, 12, { far: 'rgba(120,130,140,0.55)', near: 'rgba(40,42,46,0.6)', seed: 89 });
    } else {
      // 浅湖：倒影 + 雨点的涟漪 + 往采光井去的水流
      var lake = [-20, HZ + 4, W + 20, HZ + 4, W + 20, H, -20, H];
      g.save(); K.poly(g, lake); g.clip();
      if (!mirror(g, q, HZ + 4, 420, 0.7, 0, W, 4)) { K.poly(g, lake); fillP(g, K.lin(g, 0, HZ, 0, H, ['#6a6e74', '#3a3c40'])); }
      K.poly(g, lake); fillP(g, K.lin(g, 0, HZ, 0, H, ['rgba(70,78,88,0.45)', 'rgba(40,44,50,0.6)', 'rgba(24,26,30,0.75)']));
      // 露出水面的石板
      g.beginPath(); for (i = 2; i < 13; i += 2) { var ts = Math.pow(i / 14, 1.6), ps = path(ts), te = Math.pow((i + 0.6) / 14, 1.6), pe = path(te); g.moveTo(lerp(ps[0], ps[1], 0.1), ps[2]); g.lineTo(lerp(ps[0], ps[1], 0.9), ps[2]); g.lineTo(lerp(pe[0], pe[1], 0.92), pe[2]); g.lineTo(lerp(pe[0], pe[1], 0.08), pe[2]); g.closePath(); }
      fillP(g, 'rgba(96,92,86,0.6)');
      if (q.model >= 1) {
        r = RNG(91);
        // 往采光井去的水流（短的流纹）
        g.beginPath();
        for (i = 0; i < K.byModel(q, 0, 60, 120); i++) { var fx = r.range(200, 1500), fy = r.range(HZ + 120, H - 10), ddx = 1570 - fx, ddy = 862 - fy, dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1, L2 = r.range(20, 60) * (0.4 + (fy - HZ) / 520); g.moveTo(fx, fy); g.quadraticCurveTo(fx + ddx / dl * L2 * 0.5, fy + ddy / dl * L2 * 0.5 - 4, fx + ddx / dl * L2, fy + ddy / dl * L2 * 0.6); }
        strokeP(g, 'rgba(200,208,214,0.16)', 1.6);
        // 雨点的涟漪
        g.beginPath(); for (i = 0; i < K.byModel(q, 0, 60, 130); i++) { var cx2 = r() * W, cy2 = HZ + 20 + Math.pow(r(), 0.7) * (H - HZ - 20), cr = (2 + (cy2 - HZ) / 34) * r.range(0.6, 1.4); g.moveTo(cx2 + cr, cy2); ellArc(g, cx2, cy2, cr, cr * 0.3, 0, 0, TAU); }
        strokeP(g, 'rgba(220,226,232,0.22)', 1.1);
      }
      g.restore();
      g.beginPath(); g.moveTo(-20, HZ + 4); g.lineTo(W + 20, HZ + 4); strokeP(g, 'rgba(200,210,220,0.18)', 2);
      // 排水沟被落叶与断枝堵死
      r = RNG(93);
      for (i = 0; i < K.byModel(q, 8, 18, 30); i++) { K.ellipse(g, r.range(250, 1030), r.range(800, 860), r.range(8, 18), r.range(4, 8), r() * 3); fillP(g, r() < 0.5 ? '#5a4a22' : '#3e3218'); }
      g.beginPath(); g.moveTo(420, 830); g.lineTo(560, 816); g.moveTo(700, 840); g.lineTo(820, 822); strokeP(g, '#2a1e14', 6);
      // 采光井：水往格栅里灌（漩涡）
      if (q.light >= 1) { g.beginPath(); for (i = 0; i < 4; i++) { ellArc(g, 1570, 862, 40 + i * 30, 12 + i * 8, 0, 0.3 * i, 0.3 * i + 4.2); } strokeP(g, 'rgba(220,228,234,0.35)', 2); }
    }
    finish(g, q, { vig: 0.4 });
  }

  DM.HDBG.def('courtyard', {
    outdoor: true,
    draw: function (g, q, v) { drawCourtyard(g, q, v); },
    lights: [
      { x: 60, y: 420, r: 220, color: '#ffb060', i: 0.35, flicker: 0.02, kind: 'window' },
      { x: 300, y: 450, r: 160, color: '#ffb060', i: 0.3, flicker: 0.02, kind: 'window' }],
    key: { x: -0.3, color: '#c4c8cc', amb: '#363c42', rim: 0.3 }
  });

  /* =================================================================
   * 后巷 back_alley：刑场内墙（左）与外墙（右）夹着的一条窄巷，单点透视，头顶一线天；
   * 左墙上是刑场地下室的搬出口（矮铁门）；脚下是没铺路面的红土，雨后泥泞；
   * 右近处靠墙堆着厨房后院的柴（小铁皮檐下）；巷子尽头是厨房后院的一点灯光。
   * ================================================================= */
  function drawBackAlley(g, q) {
    var i, r, VX = 960, VY = 430, KF = 0.2;
    var fx0 = VX + (-20 - VX) * KF, fx1 = VX + (1940 - VX) * KF, ftop = VY + (-700 - VY) * KF, fbot = VY + (900 - VY) * KF, fbotR = VY + (920 - VY) * KF;
    // 一线天
    skyField(g, q, { y: 0, h: 560, pal: SKY_CLEAR, top: '#4a86c4', hor: '#d8e8f2', gx: 0.62, gy: 0.06, gs: 0.7, cover: 0.5, slant: 0.3, seed: 101, hzk: 0.3 });
    // 尽头：厨房后院（雾里的灯、木板墙）
    g.save(); K.poly(g, [fx0 - 2, ftop - 40, fx1 + 2, ftop - 40, fx1 + 2, fbotR, fx0 - 2, fbot]); g.clip(); // 巷尾外面：外墙旧门外的杉林
    var tr = ridge(fx0 - 20, fx1 + 20, 10, function () { return 300; }, 20, 109, 0.02);
    cedarRidge(g, q, tr, { h: 60, step: 9, rows: 2, color: '#3a5048', seed: 110, x0: fx0 - 20, x1: fx1 + 20, bot: fbot });
    haze(g, fx0, 260, fx1 - fx0, 120, '#dce6ea', 0.5, 0.1);
    g.restore();
    rectP(g, fx0, 360, fx1 - fx0, fbot - 360); paint(g, q, K.lin(g, 0, 360, 0, fbot, ['#8a6e54', '#5a4636']), 'wood', 0.4, 40);
    if (q.model >= 1) { g.beginPath(); for (i = 0; i < 14; i++) { var bx = lerp(fx0, fx1, i / 14); g.moveTo(bx, 360); g.lineTo(bx, fbot + 4); } strokeP(g, 'rgba(0,0,0,0.35)', 1.5); }
    K.poly(g, [930, 372, 996, 372, 996, fbot + 2, 930, fbot + 2]); fillP(g, K.lin(g, 0, 372, 0, fbot, ['#3a2e26', '#2a201a'])); // 旧门（开着一道缝）
    K.poly(g, [990, 372, 998, 372, 998, fbot + 2, 990, fbot + 2]); fillP(g, '#e8e0c8');
    if (q.light >= 1) mistBand(g, q, 470, 120, '#f0e8d8', 0.22, 103); // 雨后地面蒸起的薄雾
    // ---- 两侧的墙 ----
    var LW = bricks(g, q, { xn: -20, yn0: -700, yn1: 900, xf: fx0, yf0: ftop, yf1: fbot, nx: 40, ny: 64, seed: 104, wet: 0.85, col: '#7a3426', dk: '#4e1e14', lt: '#8e4632', mortar: '#4a3a32', vary: 0.7, light: K.lin(g, -20, 0, fx0, 0, ['rgba(10,20,40,0.38)', 'rgba(10,20,40,0.3)']) });
    var RW = bricks(g, q, { xn: 1940, yn0: -700, yn1: 920, xf: fx1, yf0: ftop, yf1: fbotR, nx: 40, ny: 64, seed: 105, wet: 0.85, col: '#7a3426', dk: '#4e1e14', lt: '#8e4632', mortar: '#4a3a32', vary: 0.7, light: K.lin(g, 1940, 0, fx1, 0, ['rgba(10,20,40,0.2)', 'rgba(10,20,40,0.1)']) });
    // 墙头的压顶（左墙较矮的内墙有一道，右墙外墙）
    var lt0 = LW.P(0, 0), lt1 = LW.P(1, 0); coping(g, q, lt0[0], lt0[1] + 6, lt1[0], lt1[1] + 2, 26, { k1: 0.25, top: '#5a5856', col: '#2e2c2a' });
    var rt0 = RW.P(0, 0), rt1 = RW.P(1, 0); coping(g, q, rt0[0], rt0[1] + 6, rt1[0], rt1[1] + 2, 26, { k1: 0.25, top: '#5a5856', col: '#2e2c2a' });
    // 右墙上的灯
    var lp = RW.P(0.42, 0.42), ls = (RW.P(0.42, 1)[1] - RW.P(0.42, 0)[1]) / 1600;
    // 早晨的阳光斜斜地照在右墙的上半段（内墙较矮，挡不住）
    if (q.light >= 1) {
      g.save(); K.poly(g, [1940, -700, fx1, ftop, fx1, fbotR, 1940, 920]); g.clip();
      var s0 = RW.P(0, 0.06), s1 = RW.P(1, 0.06), s2 = RW.P(1, 0.5), s3 = RW.P(0, 0.62);
      K.poly(g, [s0[0], s0[1] - 400, s1[0], s1[1] - 40, s2[0], s2[1], s3[0], s3[1]]); g.globalCompositeOperation = 'lighter'; fillP(g, K.lin(g, 0, 0, 0, s3[1], ['rgba(255,190,120,0.22)', 'rgba(255,170,100,0.12)']));
      g.restore();
    }
    g.save(); g.translate(lp[0], lp[1]); g.scale(-1, 1); wallLamp(g, q, 0, 0, ls * 3.2, false); g.restore();
    // ---- 搬出口：左墙下部的矮铁门（带门框、铆钉，门闩在里面） ----
    var dq = wallQuad(LW, 0.05, 0.64, 0.19, 1);
    var fr = wallQuad(LW, 0.04, 0.62, 0.2, 1);
    K.poly(g, fr); paint(g, q, '#6a6660', 'rock', 0.5, 48);
    K.poly(g, dq); paint(g, q, K.lin(g, dq[0], 0, dq[2], 0, ['#3a4642', '#2a3430', '#1e2622']), 'metal', 0.45, 60);
    if (q.model >= 1) {
      g.beginPath();
      for (i = 0; i < 4; i++) { var a0 = LW.P(lerp(0.05, 0.19, (i + 0.5) / 4), 0.66), a1 = LW.P(lerp(0.05, 0.19, (i + 0.5) / 4), 0.98); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); }
      strokeP(g, 'rgba(0,0,0,0.3)', 3);
      g.beginPath(); for (var rv = 0; rv < 5; rv++) for (var rh = 0; rh < 3; rh++) { var pr = LW.P(lerp(0.06, 0.18, rh / 2), lerp(0.68, 0.96, rv / 4)); g.moveTo(pr[0] + 3.5, pr[1]); g.arc(pr[0], pr[1], 3.5, 0, TAU); } fillP(g, 'rgba(160,170,160,0.35)');
      r = RNG(106); for (i = 0; i < K.byModel(q, 0, 10, 18); i++) { var rp = LW.P(r.range(0.05, 0.19), r.range(0.66, 1)); K.blob(g, rp[0], rp[1], r.range(3, 9), '#6a3a1a', 0.3); }
    }
    var hp = LW.P(0.175, 0.82), hs = (LW.P(0.175, 1)[1] - LW.P(0.175, 0)[1]) / 1600;
    K.rr(g, hp[0] - 10 * hs * 3, hp[1] - 18 * hs * 3, 20 * hs * 3, 36 * hs * 3, 3); fillP(g, '#3a3a36');
    K.ellipse(g, hp[0], hp[1] + 26 * hs * 3, 9 * hs * 3, 11 * hs * 3); fillP(g, '#6a5a3a');
    K.rr(g, hp[0] - 8 * hs * 3, hp[1] + 30 * hs * 3, 16 * hs * 3, 14 * hs * 3, 2); fillP(g, '#8a7444');
    // 门下的泥被门扇刮出的扇形
    if (q.model >= 1) { var dm = LW.P(0.12, 1); g.save(); g.translate(dm[0] + 30, dm[1] + 14); g.scale(1, 0.32); g.beginPath(); g.arc(0, 0, 130, -0.2, 2.2); strokeP(g, 'rgba(90,60,44,0.4)', 5); g.beginPath(); g.arc(0, 0, 105, 0.1, 1.9); strokeP(g, 'rgba(20,10,6,0.3)', 3); g.restore(); }
    var dB0 = LW.P(0.05, 1), dB1 = LW.P(0.19, 1);
    // 门的下沿与门槛石
    K.poly(g, [dB0[0] - 6, dB0[1], dB1[0] + 4, dB1[1], dB1[0] + 30, dB1[1] + 14, dB0[0] + 20, dB0[1] + 26]); paint(g, q, '#4a4640', 'rock', 0.5, 40);
    // ---- 地面：红土（泥泞、积水、车辙） ----
    var gnd = [-20, 900, fx0, fbot, fx1, fbotR, 1940, 920, 1940, H, -20, H];
    K.poly(g, gnd); paint(g, q, K.lin(g, 0, fbot, 0, H, ['#6a4232', '#8a4a32', '#7a3e2a']), 'rock', 0.6, 80, 1, 0.5);
    if (q.tex > 0) { K.poly(g, gnd); grain(g, q, 'noise', 0.5, 140, 1, 0.4); }
    if (q.light >= 1) { K.poly(g, gnd); fillP(g, K.lin(g, 0, fbot, 0, H, ['rgba(220,230,240,0.3)', 'rgba(255,220,180,0.05)', 'rgba(0,0,0,0.12)'])); }
    // 泥里的沟（往尽头收拢）与水洼
    if (q.model >= 1) {
      r = RNG(107); g.beginPath();
      for (i = 0; i < K.byModel(q, 0, 16, 30); i++) { var t0 = r.range(0.05, 1), xa = r.range(-0.6, 0.6), y0 = lerp(fbot, H, t0), x0 = VX + xa * (y0 - VY) * 1.8; var t1 = Math.max(0, t0 - r.range(0.05, 0.2)), y1 = lerp(fbot, H, t1), x1 = VX + xa * (y1 - VY) * 1.8; g.moveTo(x0, y0); g.lineTo(x1 + r.range(-6, 6), y1); }
      strokeP(g, 'rgba(60,26,14,0.35)', 3);
      g.beginPath(); for (i = 0; i < K.byModel(q, 0, 120, 260); i++) { var sx = r.range(0, W), sy = lerp(fbot, H, Math.pow(r(), 0.7)), sr = 1 + (sy - fbot) / 140; g.moveTo(sx + sr, sy); ellArc(g, sx, sy, sr, sr * 0.5, 0, 0, TAU); } fillP(g, 'rgba(180,110,80,0.4)');
    }
    if (q.model >= 1) { // 从搬出口出来、往巷子深处去的一串脚印
      r = RNG(113);
      for (i = 0; i < K.byModel(q, 0, 9, 12); i++) {
        var ft = i / 11, fy = lerp(830, 700, ft), fxx = lerp(330, 820, ft) + (i % 2 ? 14 : -14) * (1 - ft * 0.6), fs = lerp(1, 0.55, ft);
        g.save(); g.translate(fxx, fy); g.scale(fs * 2.2, fs * 0.9); g.rotate(-0.3 + ft * 0.2);
        K.ellipse(g, 0, -10, 11, 17); fillP(g, 'rgba(60,24,12,0.55)'); K.ellipse(g, 0, 16, 9, 10); fillP(g, 'rgba(60,24,12,0.55)');
        K.ellipse(g, 1, -8, 7, 12); fillP(g, 'rgba(200,215,230,0.3)');
        g.restore();
      }
    }
    puddle(g, q, 900, 960, 260, 40, { far: 'rgba(200,220,236,0.75)', rip: 'rgba(255,255,255,0.0)', near: 'rgba(50,30,22,0.6)', seed: 108 });
    puddle(g, q, 600, 780, 120, 18, { far: 'rgba(200,220,236,0.75)', rip: 'rgba(255,255,255,0.0)', near: 'rgba(120,90,80,0.6)', seed: 109 });
    puddle(g, q, 1190, 700, 90, 12, { far: 'rgba(200,220,236,0.75)', rip: 'rgba(255,255,255,0.0)', near: 'rgba(120,90,80,0.6)', seed: 110 });
    // 墙脚：AO 与长在墙根的草
    if (q.light >= 1) {
      g.beginPath(); g.moveTo(-20, 900); g.lineTo(fx0, fbot); strokeP(g, 'rgba(0,0,0,0.35)', 16);
      g.beginPath(); g.moveTo(1940, 920); g.lineTo(fx1, fbotR); strokeP(g, 'rgba(0,0,0,0.35)', 16);
    }
    if (q.model >= 1) { r = RNG(111); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 50, 100); i++) { var tw = r(), side = r() < 0.5, bxw = side ? lerp(-20, fx0, tw) : lerp(1940, fx1, tw), byw = side ? lerp(900, fbot, tw) : lerp(920, fbotR, tw), wl = (1 - tw) * 26 + 4; g.moveTo(bxw, byw); g.lineTo(bxw + r.range(-4, 4), byw - wl); } strokeP(g, 'rgba(80,110,56,0.8)', 2); }
    // ---- 右近处：柴堆与铁皮檐 ----
    var wx0 = 1500, wx1 = 1900, wb = 900;
    K.poly(g, [1470, 560, 1940, 520, 1940, 560, 1480, 590]); fillP(g, K.lin(g, 0, 520, 0, 590, ['#8a8e90', '#5a5c5e']));
    if (q.model >= 1) { g.beginPath(); for (i = 0; i < 12; i++) { var cx = lerp(1480, 1930, i / 11); g.moveTo(cx, lerp(586, 556, i / 11)); g.lineTo(cx + 4, lerp(560, 522, i / 11)); } strokeP(g, 'rgba(0,0,0,0.3)', 2); }
    g.beginPath(); g.moveTo(1510, 590); g.lineTo(1510, wb); strokeP(g, '#2a2420', 10);
    r = RNG(112);
    var rows = 8, per = K.byModel(q, 7, 9, 10);
    K.poly(g, [wx0 + 8, wb, wx0 + 8, wb - 200, wx0 + 40, wb - 290, wx1 - 60, wb - 300, wx1, wb - 240, wx1 + 10, wb]); fillP(g, 'rgba(30,18,12,0.35)');
    for (var j = 0; j < rows; j++) for (i = 0; i < per; i++) {
      var lx = wx0 + 30 + (i + (j % 2) * 0.5) * (wx1 - wx0 - 40) / per, ly = wb - 22 - j * 36 + r.range(-3, 3), lr = r.range(13, 21);
      if (lx > wx1 - 10 || (j >= 6 && (i < j - 5 || i > per - (j - 4) || r() < 0.3))) continue;
      K.ellipse(g, lx, ly, lr, lr * 0.95); fillP(g, K.rad(g, lx - lr * 0.2, ly - lr * 0.2, 0, lr, [[0, mixc(mixc('#c09a70', '#8a6a48', r()), '#3a2618', 0.4 - j * 0.04)], [0.6, '#7a5a3a'], [0.85, '#4a3220'], [1, '#22140a']]));
      if (q.model >= 2) { K.ellipse(g, lx, ly, lr * 0.45, lr * 0.42); strokeP(g, 'rgba(60,36,20,0.35)', 1); }
    }
    if (q.light >= 1) K.contact(g, (wx0 + wx1) / 2, wb + 6, 240, 16, 0.5);
    finish(g, q, { vig: 0.3 });
  }

  DM.HDBG.def('back_alley', {
    outdoor: true,
    draw: function (g, q) { drawBackAlley(g, q); },
    lights: [],
    key: { x: 0.7, color: '#ffe0b0', amb: '#7a7a84', rim: 0.5 }
  });

  /* =================================================================
   * 共用：芦苇、钟楼、寺的屋顶
   * ================================================================= */
  // 芦苇丛：x0..x1 之间、根在 base（可为函数），顶在 top 附近。o: lean(风向的弯曲) seed col plume lit(受光色) n
  function reeds(g, q, x0, x1, base, top, o) {
    o = o || {};
    var r = RNG(o.seed || 11), n = Math.round((o.n || 1) * K.byModel(q, 40, 90, 170) * (x1 - x0) / 1000), lean = o.lean === undefined ? 0.2 : o.lean, i;
    var col = o.col || '#2a3324', dk = K.shade(col, -0.5), lit = o.lit;
    var stems = [];
    for (i = 0; i < n; i++) {
      var x = lerp(x0, x1, r()), b = typeof base === 'function' ? base(x) : base, h = (b - top) * r.range(0.55, 1.05);
      stems.push([x, b + r.range(0, 30), h, lean * r.range(0.6, 1.3) + r.range(-0.06, 0.06), r()]);
    }
    stems.sort(function (a, b) { return a[1] - b[1]; });
    for (i = 0; i < stems.length; i++) {
      var s = stems[i], sx = s[0], sb = s[1], sh = s[2], ln = s[3], ex = sx + ln * sh, ey = sb - sh * (1 - Math.abs(ln) * 0.35);
      var c = mixc(dk, col, 0.3 + 0.7 * (i / stems.length));
      g.beginPath(); g.moveTo(sx, sb); g.quadraticCurveTo(sx + ln * sh * 0.2, sb - sh * 0.6, ex, ey); strokeP(g, c, Math.max(1.2, sh * 0.009));
      if (q.model >= 1) { // 两三片长叶
        for (var k = 0; k < 2; k++) {
          var lt = r.range(0.25, 0.65), lx = lerp(sx, ex, lt * lt), ly = lerp(sb, ey, lt), dir = r() < 0.5 ? -1 : 1, ll = sh * r.range(0.18, 0.3);
          g.beginPath(); g.moveTo(lx, ly); g.quadraticCurveTo(lx + dir * ll * 0.5 + ln * ll, ly - ll * 0.35, lx + dir * ll * 0.8 + ln * ll * 1.6, ly + ll * 0.25);
          strokeP(g, c, Math.max(1, sh * 0.012));
        }
      }
      if (o.plume !== false && s[4] < 0.7) { // 穗
        var pc = o.plume || '#6a5e4a', pl = sh * 0.16;
        g.save(); g.translate(ex, ey); g.rotate(ln * 1.4 + 0.15);
        K.ellipse(g, 0, pl * 0.4, pl * 0.13, pl * 0.55); fillP(g, pc);
        if (lit && q.light >= 1) { K.ellipse(g, -pl * 0.04, pl * 0.35, pl * 0.05, pl * 0.4); fillP(g, lit); }
        g.restore();
      }
    }
  }
  // 钟楼（鹃川寺）：x 为中心，base 为基坛底，s 缩放（s=1 时总高约 290）。o: lit(盂兰盆的灯笼) clear wall dark
  function shoro(g, q, x, base, s, o) {
    o = o || {};
    var wood = o.clear ? '#6a4a36' : '#2e221c', woodDk = K.shade(wood, -0.5), tile = o.clear ? '#4a5058' : '#1c1e24', i;
    if (o.silhouette) { wood = woodDk = tile = o.silhouette; }
    // 基坛
    K.poly(g, [x - 112 * s, base, x + 112 * s, base, x + 104 * s, base - 30 * s, x - 104 * s, base - 30 * s]);
    if (o.silhouette) fillP(g, o.silhouette); else paint(g, q, K.lin(g, 0, base - 30 * s, 0, base, [o.clear ? '#a8a49a' : '#4a4844', o.clear ? '#6a6660' : '#2a2826']), 'rock', 0.4, 40);
    // 后柱、前柱
    g.beginPath(); g.moveTo(x - 66 * s, base - 30 * s); g.lineTo(x - 60 * s, base - 196 * s); g.moveTo(x + 66 * s, base - 30 * s); g.lineTo(x + 60 * s, base - 196 * s); strokeP(g, woodDk, 9 * s);
    g.beginPath(); g.moveTo(x - 92 * s, base - 30 * s); g.lineTo(x - 82 * s, base - 200 * s); g.moveTo(x + 92 * s, base - 30 * s); g.lineTo(x + 82 * s, base - 200 * s); strokeP(g, wood, 13 * s);
    // 贯（横梁）
    rectP(g, x - 96 * s, base - 196 * s, 192 * s, 12 * s); fillP(g, wood);
    rectP(g, x - 94 * s, base - 120 * s, 188 * s, 7 * s); fillP(g, woodDk);
    // 钟
    if (!o.silhouette) {
      g.beginPath(); g.moveTo(x, base - 194 * s); g.lineTo(x, base - 184 * s); strokeP(g, '#1a1410', 4 * s);
      g.beginPath(); g.moveTo(x - 20 * s, base - 182 * s); g.quadraticCurveTo(x - 30 * s, base - 160 * s, x - 34 * s, base - 108 * s); g.lineTo(x + 34 * s, base - 108 * s); g.quadraticCurveTo(x + 30 * s, base - 160 * s, x + 20 * s, base - 182 * s); g.closePath();
      fillP(g, K.lin(g, x - 34 * s, 0, x + 34 * s, 0, o.clear ? ['#5a7a6a', '#3a5a4a', '#1e2e26'] : o.lit ? ['#7a6040', '#4a4032', '#1a1812'] : ['#3a4a44', '#26302c', '#101412']));
      if (q.model >= 1) { g.beginPath(); for (i = 0; i < 3; i++) { g.moveTo(x - 32 * s, base - (120 + i * 24) * s); g.lineTo(x + 32 * s, base - (120 + i * 24) * s); } strokeP(g, 'rgba(0,0,0,0.25)', 1.5 * s); }
      // 撞木
      rectP(g, x + 38 * s, base - 140 * s, 60 * s, 8 * s); fillP(g, woodDk);
    }
    // 屋顶（入母屋造，翘起的檐角）
    var ey = base - 196 * s;
    g.beginPath();
    g.moveTo(x - 150 * s, ey - 22 * s); g.quadraticCurveTo(x - 120 * s, ey - 6 * s, x - 90 * s, ey - 4 * s); g.lineTo(x + 90 * s, ey - 4 * s); g.quadraticCurveTo(x + 120 * s, ey - 6 * s, x + 150 * s, ey - 22 * s);
    g.quadraticCurveTo(x + 110 * s, ey - 30 * s, x + 64 * s, ey - 66 * s); g.lineTo(x + 52 * s, ey - 104 * s); g.lineTo(x - 52 * s, ey - 104 * s); g.lineTo(x - 64 * s, ey - 66 * s); g.quadraticCurveTo(x - 110 * s, ey - 30 * s, x - 150 * s, ey - 22 * s); g.closePath();
    if (o.silhouette) fillP(g, o.silhouette);
    else {
      fillP(g, K.lin(g, 0, ey - 104 * s, 0, ey, [K.shade(tile, o.clear ? 0.25 : 0.12), tile, K.shade(tile, -0.4)]));
      if (q.model >= 1) { g.save(); g.clip(); g.beginPath(); for (i = -14; i <= 14; i++) { g.moveTo(x + i * 10 * s, ey - 104 * s); g.lineTo(x + i * 11 * s, ey); } strokeP(g, 'rgba(0,0,0,0.25)', 1.5 * s); g.restore(); }
      // 破风（山墙三角）与鬼瓦
      K.poly(g, [x - 40 * s, ey - 70 * s, x + 40 * s, ey - 70 * s, x, ey - 100 * s]); fillP(g, o.clear ? '#d8cfc0' : '#3a3430');
      rectP(g, x - 58 * s, ey - 110 * s, 116 * s, 8 * s); fillP(g, K.shade(tile, -0.3));
      K.ellipse(g, x - 58 * s, ey - 108 * s, 7 * s, 9 * s); fillP(g, K.shade(tile, -0.3)); K.ellipse(g, x + 58 * s, ey - 108 * s, 7 * s, 9 * s); fillP(g, K.shade(tile, -0.3));
      // 檐下的阴影
      if (q.light >= 1) { rectP(g, x - 96 * s, ey - 4 * s, 192 * s, 26 * s); fillP(g, K.lin(g, 0, ey - 4 * s, 0, ey + 22 * s, ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'])); }
    }
    if (o.lit) { // 盂兰盆：檐角挂着灯笼
      chochin(g, q, x - 128 * s, ey + 18 * s, 22 * s, 30 * s, { col: '#f6b050', sl: 20 * s, mark: '#c02818' });
      chochin(g, q, x + 128 * s, ey + 18 * s, 22 * s, 30 * s, { col: '#f6b050', sl: 20 * s, mark: '#c02818' });
      if (q.light >= 1) K.glow(g, x, base - 110 * s, 160 * s, '#ffa040', 0.25);
    }
  }

  /* =================================================================
   * 不归桥 bridge：跨鹃川的小石桥（两孔石拱、木栏杆），桥下芦苇滩；远处是鹃川寺的钟楼与杉林。
   *   默认：台风夜，浊流；past：1994 年盂兰盆之夜（栏杆上挂着提灯，河上漂着灯笼，堤上的送火）；
   *   clear：台风过后的晴空，清亮的河，淡淡的虹。
   * ================================================================= */
  var BR = { x0: 400, x1: 1520, yL: 374, yR: 354, hump: 34, water: 560, arches: [[690, 214, 168], [1230, 214, 168]], spring: 604 };
  function brTop(x) { var t = (x - BR.x0) / (BR.x1 - BR.x0); return lerp(BR.yL, BR.yR, t) - BR.hump * Math.sin(PI * sat(t)); }
  function bridgeFacePath(g) {
    g.beginPath();
    g.moveTo(BR.x0 - 10, brTop(BR.x0) + 2);
    for (var x = BR.x0; x <= BR.x1; x += 20) g.lineTo(x, brTop(x) + 2);
    g.lineTo(BR.x1 + 10, brTop(BR.x1) + 2); g.lineTo(BR.x1 + 30, 660); g.lineTo(BR.x0 - 30, 660); g.closePath();
    for (var i = 0; i < BR.arches.length; i++) { var a = BR.arches[i]; g.moveTo(a[0] + a[1], BR.spring); g.ellipse ? g.ellipse(a[0], BR.spring, a[1], a[2], 0, 0, TAU, true) : ellArc(g, a[0], BR.spring, a[1], a[2], 0, 0, TAU, true); }
  }
  function drawBridgeBody(g, q, v) {
    var past = v === 'past', clear = v === 'clear', i, a;
    // 石面
    g.save(); bridgeFacePath(g); g.clip('evenodd');
    stoneFace(g, q, BR.x0 - 40, 300, BR.x1 + 40, 660, { nx: 30, ny: 10, seed: 201, wet: clear ? 0.35 : 0.8, col: clear ? '#9a968c' : '#5e5a54', dk: clear ? '#827e74' : '#48443e', lt: clear ? '#b4afa4' : '#706b64', mortar: clear ? '#5a564e' : '#24221e', vary: 0.5,
      light: clear ? K.lin(g, 0, 0, W, 0, ['rgba(255,240,210,0.15)', 'rgba(0,0,0,0.12)']) : past ? K.lin(g, 0, 330, 0, 600, ['rgba(40,20,30,0.45)', 'rgba(8,8,34,0.7)']) : 'rgba(8,10,14,0.4)' });
    // 拱券石（放射状的楔石）
    for (i = 0; i < BR.arches.length; i++) {
      a = BR.arches[i];
      g.beginPath(); g.moveTo(a[0] + a[1] + 34, BR.spring); ellArc(g, a[0], BR.spring, a[1] + 34, a[2] + 34, 0, 0, -PI, true); g.lineTo(a[0] - a[1], BR.spring); ellArc(g, a[0], BR.spring, a[1], a[2], 0, PI, TAU); g.closePath();
      fillP(g, clear ? '#a8a398' : past ? '#2a2a38' : '#4a4640');
      g.beginPath();
      for (var k = 0; k <= 15; k++) { var t = PI + k / 15 * PI; g.moveTo(a[0] + Math.cos(t) * a[1], BR.spring + Math.sin(t) * a[2]); g.lineTo(a[0] + Math.cos(t) * (a[1] + 34), BR.spring + Math.sin(t) * (a[2] + 34)); }
      strokeP(g, clear ? 'rgba(60,56,50,0.6)' : 'rgba(10,10,10,0.6)', 2.5);
      // 拱腹（看得见的一点内侧，暗）
      g.beginPath(); g.moveTo(a[0] - a[1], BR.spring); ellArc(g, a[0], BR.spring, a[1], a[2], 0, PI, TAU); ellArc(g, a[0] + 10, BR.spring + 4, a[1] - 14, a[2] - 18, 0, TAU, PI, true); g.closePath();
      fillP(g, clear ? 'rgba(40,40,36,0.55)' : 'rgba(0,0,0,0.6)');
    }
    // 水痕与青苔（水位线附近）
    if (q.model >= 1) { rectP(g, 0, 520, W, 50); fillP(g, K.lin(g, 0, 520, 0, 570, [clear ? 'rgba(60,70,40,0)' : 'rgba(20,30,16,0)', clear ? 'rgba(60,80,40,0.5)' : 'rgba(20,30,16,0.6)'])); }
    g.restore();
    // 桥面的压顶石（边缘）
    g.beginPath(); g.moveTo(BR.x0 - 12, brTop(BR.x0)); for (var x = BR.x0; x <= BR.x1; x += 20) g.lineTo(x, brTop(x)); g.lineTo(BR.x1 + 12, brTop(BR.x1));
    strokeP(g, clear ? '#c8c2b4' : past ? '#4a4a5a' : '#7a766e', 14);
    g.beginPath(); g.moveTo(BR.x0 - 12, brTop(BR.x0) + 8); for (x = BR.x0; x <= BR.x1; x += 20) g.lineTo(x, brTop(x) + 8); g.lineTo(BR.x1 + 12, brTop(BR.x1) + 8);
    strokeP(g, 'rgba(0,0,0,0.45)', 3);
    // 木栏杆：柱 + 上下两道横木
    var wood = clear ? '#7a5a40' : past ? '#2a2026' : '#3a2e26', wdk = K.shade(wood, -0.5), posts = [];
    for (x = BR.x0 + 6; x <= BR.x1 - 4; x += 70) posts.push(x);
    for (i = 0; i < posts.length; i++) {
      var px = posts[i], pt = brTop(px);
      rectP(g, px - 7, pt - 74, 14, 74); fillP(g, K.lin(g, px - 7, 0, px + 7, 0, [K.shade(wood, clear ? 0.3 : 0.12), wood, wdk]));
      K.poly(g, [px - 8, pt - 74, px + 8, pt - 74, px, pt - 84]); fillP(g, wdk); // 柱头
    }
    for (var rr = 0; rr < 2; rr++) {
      var off = rr ? 30 : 64;
      g.beginPath(); g.moveTo(BR.x0, brTop(BR.x0) - off); for (x = BR.x0; x <= BR.x1; x += 20) g.lineTo(x, brTop(x) - off); g.lineTo(BR.x1, brTop(BR.x1) - off);
      strokeP(g, wdk, rr ? 7 : 10); g.save(); g.translate(0, -2); strokeP(g, K.shade(wood, clear ? 0.35 : 0.1), rr ? 2 : 3); g.restore();
    }
    if (!clear && q.light >= 1) { // 雨夜里栏杆上的湿亮
      g.beginPath(); g.moveTo(BR.x0, brTop(BR.x0) - 68); for (x = BR.x0; x <= BR.x1; x += 20) g.lineTo(x, brTop(x) - 68); strokeP(g, past ? 'rgba(255,170,90,0.25)' : 'rgba(190,200,210,0.18)', 1.5);
    }
    return posts;
  }

  function drawBridge(g, q, v) {
    var past = v === 'past', clear = v === 'clear', storm = !past && !clear, i, r, pal = clear ? SKY_CLEAR : past ? SKY_NIGHT94 : SKY_STORM;
    // ---- 天空 ----
    if (clear) skyField(g, q, { h: 620, pal: SKY_CLEAR, gx: 0.18, gy: 0.12, gs: 0.6, cover: 0.32, seed: 211, hzk: 0.3 });
    else if (past) skyField(g, q, { h: 620, pal: SKY_NIGHT94, gx: 0.3, gy: 0.16, gs: 0.45, gw: 0.12, cover: 0.3, seed: 212, stars: 260 });
    else skyField(g, q, { h: 620, pal: SKY_STORM, top: '#1a1e24', hor: '#4a525a', gx: 0.62, gy: 0.2, gs: 0.3, cover: 0.85, slant: 0.5, seed: 213 });
    if (past) { // 满月（盂兰盆的十五夜）
      K.glow(g, 576, 112, 220, '#c8c0f0', 0.3); K.ellipse(g, 576, 112, 36, 36); fillP(g, K.rad(g, 568, 104, 0, 38, [[0, '#fffbe8'], [0.8, '#efe6c8'], [1, '#d8cca8']]));
      if (q.model >= 1) { K.blob(g, 586, 104, 10, '#c8bc98', 0.4); K.blob(g, 566, 124, 8, '#c8bc98', 0.35); }
    }
    if (clear && q.light >= 1) { // 淡淡的虹
      g.save(); g.globalCompositeOperation = 'lighter';
      var rb = ['#ff5040', '#ffa030', '#ffe040', '#60e070', '#40a0ff', '#8060ff'];
      for (i = 0; i < rb.length; i++) { g.beginPath(); g.arc(860, 900, 640 - i * 12, PI * 1.08, PI * 1.62); strokeP(g, rb[i], 12, 0.09); }
      g.restore();
    }
    if (storm) rainVeil(g, q, 0, 120, W, 460, 0.12, 214, 0.35);
    // ---- 远山与杉林 ----
    var mcol = clear ? '#5a7a8a' : past ? '#141634' : '#2c343c';
    var m1 = mount(g, q, { base: 420, h: 150, amp: 30, seed: 215, color: mcol, top: clear ? '#7a98a8' : K.shade(mcol, 0.08), waves: 1.6, ph: 0.4 });
    if (clear || storm) haze(g, 0, 300, W, 160, clear ? '#c8dce8' : '#5a626a', 0, clear ? 0.45 : 0.4);
    var m2 = mount(g, q, { base: 520, h: 110, amp: 20, seed: 216, color: clear ? '#2e4a3a' : past ? '#0a0c1e' : '#1a2024', waves: 1.1, ph: 2.1 });
    cedarRidge(g, q, m2, { h: 46, step: 11, rows: 2, color: clear ? '#22382a' : past ? '#080a18' : '#161c1e', seed: 217, lit: clear ? 'rgba(160,200,150,0.35)' : null });
    // 寺的山（右）
    var hill = [1220, 600, 1300, 470, 1400, 400, 1500, 370, 1640, 356, 1800, 372, 1940, 400, 1940, 600];
    K.poly(g, hill); fillP(g, clear ? '#2a4030' : past ? '#0a0a1a' : '#141a1c');
    r = RNG(218);
    var cedarCol = clear ? '#24402c' : past ? '#0c0c1e' : '#182022';
    sugi(g, q, 1450, 420, 300, { seed: 219, col: cedarCol, bark: clear ? '#5a3a2a' : '#1a1414', wet: storm, lit: clear ? '#4a7a4a' : past ? '#1a1a34' : '#2a3434' });
    sugi(g, q, 1850, 400, 330, { seed: 220, col: cedarCol, bark: clear ? '#5a3a2a' : '#1a1414', wet: storm, lit: clear ? '#4a7a4a' : past ? '#1a1a34' : '#2a3434' });
    // 本堂的屋顶一角
    K.poly(g, [1330, 420, 1360, 396, 1400, 372, 1500, 372, 1500, 430, 1330, 430]); fillP(g, clear ? '#3a4048' : past ? '#121226' : '#1a1e22');
    if (past) { rectP(g, 1360, 430, 140, 26); fillP(g, '#ffb860'); K.glow(g, 1430, 440, 140, '#ffa040', 0.3); }
    shoro(g, q, 1640, 362, 0.98, { clear: clear, lit: past, silhouette: storm ? '#111518' : null });
    if (past) { // 从钟楼沿参道下来的提灯
      lanternString(g, q, 1520, 230, 1240, 480, 40, K.byModel(q, 4, 6, 8), { s: 0.55, cols: ['#f8b050', '#f4903a'] });
    }
    if (storm || clear) haze(g, 0, 380, W, 200, clear ? '#d8e8f0' : '#4a5258', 0, clear ? 0.25 : 0.35);
    // ---- 对岸（低低的芦苇与河滩，拱洞里看得见） ----
    K.poly(g, [0, 540, 400, 536, 900, 546, 1400, 538, 1940, 548, 1940, 600, 0, 600]); fillP(g, clear ? '#4a5a3a' : past ? '#0c0c1c' : '#1e2420');
    reeds(g, q, 420, 1460, 566, 500, { seed: 221, n: 0.6, col: clear ? '#5a6a3a' : past ? '#10101e' : '#20261e', lean: storm ? 0.35 : 0.08, plume: clear ? '#a89a7a' : past ? '#1a1828' : '#2e2e2a' });
    if (past) { // 对岸河滩上的送火
      bonfire(g, q, 820, 552, 0.55, 222); bonfire(g, q, 1110, 556, 0.4, 223);
    }
    // ---- 两岸的堤 ----
    var bankL = [-20, 404, 220, 392, 398, 376, 430, 420, 440, 600, -20, 600];
    K.poly(g, bankL); paint(g, q, K.lin(g, 0, 380, 0, 600, clear ? ['#5a7a3a', '#3a4a2a'] : past ? ['#14142a', '#0a0a16'] : ['#262c24', '#161a16']), 'noise', 0.4, 80);
    stoneFace(g, q, 330, 430, 440, 600, { nx: 4, ny: 6, seed: 224, wet: clear ? 0.3 : 0.8, col: clear ? '#8a867c' : '#4a4640', dk: clear ? '#726e66' : '#38342e', lt: clear ? '#a29e94' : '#5a5650', light: past ? 'rgba(10,10,40,0.5)' : null, yf0: 410, yf1: 600 });
    // 左端的电线杆与路灯（台风夜）
    if (!clear) {
      g.beginPath(); g.moveTo(300, 404); g.lineTo(306, 150); strokeP(g, past ? '#0e0e18' : '#1e1a18', 11);
      g.beginPath(); g.moveTo(306, 170); g.quadraticCurveTo(340, 160, 360, 190); strokeP(g, past ? '#0e0e18' : '#1e1a18', 5);
      K.poly(g, [348, 188, 374, 188, 368, 200, 354, 200]); fillP(g, '#2a2420');
      if (storm) { bulbGlow(g, q, 361, 204, 200, '#ffc070', 0.5); if (q.light >= 1) K.shaft(g, [352, 202, 370, 202, 470, 400, 260, 400], '#ffc070', 0.1, 361, 202, 361, 400); }
      g.beginPath(); g.moveTo(306, 156); g.quadraticCurveTo(900, 230, 1940, 140); strokeP(g, past ? '#0a0a14' : '#14141a', 2);
    }
    var bankR = [1500, 356, 1600, 352, 1700, 372, 1940, 420, 1940, 600, 1480, 600];
    K.poly(g, bankR); paint(g, q, K.lin(g, 0, 350, 0, 600, clear ? ['#5a7a3a', '#3a4a2a'] : past ? ['#14142a', '#0a0a16'] : ['#262c24', '#161a16']), 'noise', 0.4, 80);
    // ---- 桥 ----
    var posts = drawBridgeBody(g, q, v);
    if (storm && q.light >= 1) { K.glow(g, 420, 330, 260, '#ffb060', 0.18); }
    if (past) { // 栏杆上挂的提灯
      for (i = 1; i < posts.length; i += 2) { var px = posts[i]; chochin(g, q, px, brTop(px) - 86 + 30, 24, 32, { col: i % 4 === 1 ? '#f8b458' : '#f48a3c', sl: 6, mark: '#b82818' }); }
    }
    // ---- 河 ----
    var WY = BR.water, WH = 280;
    riverField(g, q, 0, WY, W, WH, { mode: clear ? 'clear' : past ? 'night' : 'flood', seed: 225, far: '#5a5444', near: '#2e281e', foam: storm ? 1 : 0.6 });
    var wob = storm ? 10 : past ? 3 : 4, ra = storm ? 0.25 : past ? 0.62 : 0.4;
    mirror(g, q, WY, 300, ra, 0, W, wob);
    rectP(g, 0, WY, W, WH); fillP(g, K.lin(g, 0, WY, 0, WY + WH, clear ? ['rgba(90,140,170,0.25)', 'rgba(20,60,70,0.45)'] : past ? ['rgba(10,10,40,0.2)', 'rgba(4,4,16,0.6)'] : ['rgba(80,70,52,0.35)', 'rgba(30,26,20,0.65)']));
    if (q.model >= 1) { // 水位线：桥墩与岸边的白浪 / 细波
      r = RNG(226); g.beginPath();
      for (i = 0; i < K.byModel(q, 0, 60, 120); i++) { var fx = r() * W, fy = WY + Math.pow(r(), 2) * 30, fl = r.range(10, 50); g.moveTo(fx, fy); g.lineTo(fx + fl, fy + r.range(-1, 1)); }
      strokeP(g, clear ? 'rgba(255,255,255,0.4)' : past ? 'rgba(255,180,100,0.18)' : 'rgba(210,204,186,0.35)', 2);
      if (storm) { for (i = 0; i < 3; i++) { var bx = [BR.x0 + 10, 960, BR.x1 - 10][i]; K.blob(g, bx, WY + 6, 60, '#c8c0aa', 0.35); } }
    }
    if (storm && q.model >= 1) { // 漂流的树枝
      r = RNG(227);
      for (i = 0; i < 4; i++) { var lx = r.range(100, 1300), ly = r.range(WY + 40, WY + 200), ll = r.range(60, 140); g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + ll, ly + r.range(-8, 8)); g.moveTo(lx + ll * 0.6, ly); g.lineTo(lx + ll * 0.8, ly - 18); strokeP(g, '#1a140e', 5); }
    }
    if (past) { // 灯笼流
      var tl = [[230, 640, 0.7], [520, 610, 0.5], [700, 700, 0.9], [960, 630, 0.55], [1150, 680, 0.8], [1340, 616, 0.5], [400, 760, 1.1], [860, 790, 1.2]];
      for (i = 0; i < K.byModel(q, 4, 6, tl.length); i++) toro(g, q, tl[i][0], tl[i][1], tl[i][2], { mark: true });
    }
    if (clear && q.light >= 1) { // 水面的阳光闪烁
      r = RNG(228); g.save(); g.globalCompositeOperation = 'lighter';
      for (i = 0; i < K.byModel(q, 0, 60, 140); i++) { var sx = r.range(0, 1400), sy = WY + Math.pow(r(), 1.5) * WH; K.ellipse(g, sx, sy, r.range(3, 9), 1.4); fillP(g, 'rgba(255,250,230,' + r.range(0.2, 0.7).toFixed(2) + ')'); }
      g.restore();
    }
    // ---- 近岸：河滩、芦苇、上桥的小路 ----
    var shore = [-20, 800, 300, 790, 700, 812, 1100, 806, 1460, 790, 1500, 1100, -20, 1100];
    K.poly(g, shore); paint(g, q, K.lin(g, 0, 790, 0, H, clear ? ['#6a6450', '#4a4a34'] : past ? ['#14121e', '#08080e'] : ['#2a261e', '#14120e']), 'rock', 0.5, 70);
    if (q.light >= 1) { K.poly(g, shore); fillP(g, K.lin(g, 0, 790, 0, 840, [clear ? 'rgba(220,240,250,0.25)' : past ? 'rgba(255,160,80,0.08)' : 'rgba(160,170,180,0.15)', 'rgba(0,0,0,0)'])); }
    // 右边的堤坡（小路从这里上桥）
    var slope = [1496, 356, 1620, 350, 1940, 416, 1940, H + 20, 1390, H + 20, 1420, 860, 1460, 640, 1480, 480];
    smoothPath(g, slope, true); paint(g, q, K.lin(g, 1400, 0, 1940, 0, clear ? ['#3e5a28', '#5e7e3a'] : past ? ['#0a0a14', '#12121e'] : ['#161c16', '#242a20']), 'noise', 0.45, 80);
    if (q.light >= 1) { smoothPath(g, slope, true); fillP(g, K.lin(g, 0, 350, 0, H, [clear ? 'rgba(255,240,200,0.12)' : 'rgba(0,0,0,0)', 'rgba(0,0,0,0.35)'])); }
    // 堤坡边缘的灌木
    r = RNG(236);
    for (i = 0; i < K.byModel(q, 4, 8, 12); i++) { var by = lerp(420, 1040, i / 11), bx2 = lerp(1490, 1420, i / 11) + r.range(-10, 20), br2 = r.range(36, 70) * (0.6 + by / 1400); K.blob(g, bx2, by, br2, clear ? '#2e4a22' : past ? '#08080e' : '#121812', 0.9); if (clear) K.blob(g, bx2 - br2 * 0.3, by - br2 * 0.3, br2 * 0.5, '#5a8a3a', 0.5); }
    // 小路
    var path = [1528, 360, 1584, 356, 1606, 440, 1656, 580, 1728, 760, 1810, 940, 1870, H + 10, 1690, H + 10, 1650, 940, 1594, 760, 1556, 600, 1538, 460];
    smoothPath(g, path, true); paint(g, q, K.lin(g, 0, 360, 0, H, clear ? ['#a8946a', '#8a7450'] : past ? ['#17151d', '#100e15'] : ['#2e2820', '#221e18']), 'rock', 0.5, 60);
    if (q.model >= 1) { // 踏石
      r = RNG(235);
      for (i = 0; i < 10; i++) {
        var t = (i + 0.5) / 10, py = lerp(420, 1060, t), pxm = lerp(1560, 1780, t * t * 0.4 + t * 0.6), pw = lerp(16, 52, t) * r.range(0.8, 1.1), ph = lerp(4, 12, t);
        K.ellipse(g, pxm + r.range(-6, 6) * t, py, pw, ph); fillP(g, clear ? '#b0a48a' : past ? '#211f28' : '#3a3630');
        K.ellipse(g, pxm, py + ph * 0.5, pw, ph * 0.5); fillP(g, 'rgba(0,0,0,0.3)');
      }
      if (!clear && q.light >= 1) { smoothPath(g, path, true); fillP(g, K.lin(g, 0, 400, 0, H, ['rgba(160,170,180,0.12)', 'rgba(0,0,0,0)'])); }
    }
    if (storm) puddle(g, q, 1700, 980, 90, 16, { far: 'rgba(80,84,90,0.6)', near: 'rgba(30,28,24,0.6)', seed: 229, rip: 'rgba(180,190,200,0.1)' });
    // 堤坡上的草
    if (q.model >= 1) { r = RNG(230); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 50, 100); i++) { var gy = r.range(420, H), gx = r() < 0.5 ? lerp(1538, 1690, (gy - 400) / 680) + r.range(-14, 4) : lerp(1600, 1870, (gy - 400) / 680) + r.range(-4, 16), gl = r.range(8, 18) * (gy / 700), wl = storm ? 5 : 1; g.moveTo(gx - gl * 0.4, gy - gl * 0.8 + wl); g.lineTo(gx, gy); g.lineTo(gx + wl, gy - gl); g.moveTo(gx, gy); g.lineTo(gx + gl * 0.45 + wl, gy - gl * 0.7); } strokeP(g, clear ? 'rgba(100,140,60,0.85)' : past ? 'rgba(26,26,42,0.95)' : 'rgba(44,54,40,0.95)', 2); }
    // 芦苇滩
    var reedCol = clear ? '#5a6e34' : past ? '#0e0e1a' : '#1e261c';
    reeds(g, q, 160, 1360, function (x) { return 860 + Math.sin(x * 0.01) * 20; }, 640, { seed: 231, n: 1, col: reedCol, lean: storm ? 0.42 : past ? 0.05 : 0.12, plume: clear ? '#c8b890' : past ? '#2a2234' : '#3a3830', lit: clear ? '#fff4d8' : past ? 'rgba(255,170,100,0.5)' : 'rgba(150,160,160,0.6)' });
    reeds(g, q, -20, 640, H + 20, 760, { seed: 232, n: 0.8, col: K.shade(reedCol, -0.3), lean: storm ? 0.5 : 0.08, plume: clear ? '#b4a47c' : past ? '#1a1624' : '#3a362c' });
    if (past && q.model >= 1) { // 萤火
      r = RNG(233); g.save(); g.globalCompositeOperation = 'lighter';
      for (i = 0; i < K.byModel(q, 0, 16, 30); i++) { var fx2 = r.range(160, 1360), fy2 = r.range(640, 960); K.glow(g, fx2, fy2, 14, '#d8ff90', 0.5); K.ellipse(g, fx2, fy2, 2, 2); fillP(g, '#f0ffc8'); }
      g.restore();
    }
    if (clear && q.light >= 2) { // 斜照的晨光、飞鸟
      K.shaft(g, [0, 0, 420, 0, 1100, H, 300, H], '#fff2d0', 0.08, 0, 0, 800, H);
      g.beginPath(); var birds = [[760, 210, 1], [800, 190, 0.8], [836, 222, 0.7], [1080, 160, 0.6]];
      for (i = 0; i < birds.length; i++) { var b = birds[i]; g.moveTo(b[0] - 14 * b[2], b[1] - 4 * b[2]); g.quadraticCurveTo(b[0] - 6 * b[2], b[1] - 10 * b[2], b[0], b[1]); g.quadraticCurveTo(b[0] + 6 * b[2], b[1] - 10 * b[2], b[0] + 14 * b[2], b[1] - 4 * b[2]); }
      strokeP(g, '#2a3440', 2.2);
    }
    if (storm) rainVeil(g, q, 0, 400, W, 680, 0.08, 234, 0.4);
    finish(g, q, { vig: clear ? 0.22 : 0.45 });
  }

  DM.HDBG.def('bridge', {
    outdoor: true,
    draw: function (g, q, v) { drawBridge(g, q, v || ''); },
    lights: function (v) {
      if (v === 'clear') return [];
      if (v === 'past') return [
        { x: 820, y: 520, r: 220, color: '#ff8a30', i: 0.5, flicker: 0.25, kind: 'fire' },
        { x: 1110, y: 530, r: 160, color: '#ff8a30', i: 0.4, flicker: 0.25, kind: 'fire' },
        { x: 960, y: 300, r: 420, color: '#ffa040', i: 0.3, flicker: 0.08, kind: 'lamp' },
        { x: 700, y: 680, r: 120, color: '#ffa040', i: 0.35, flicker: 0.12, kind: 'lamp' }];
      return [{ x: 361, y: 204, r: 300, color: '#ffc070', i: 0.45, flicker: 0.05, kind: 'lamp' }];
    },
    key: function (v) {
      if (v === 'clear') return { x: 0.15, color: '#fff4dc', amb: '#9ab4c8', rim: 0.6 };
      if (v === 'past') return { x: 0.45, color: '#ffb070', amb: '#1c1c3c', rim: 0.5 };
      return { x: 0.2, color: '#c0c8d0', amb: '#2a3036', rim: 0.35 };
    }
  });

  /* =================================================================
   * 鹃川寺 temple：小小的山寺。正面是本堂（入母屋屋顶、格子门、赛钱箱与鳄口），右边钟楼，
   * 左边参天的杉树与石灯笼，前景是长着青苔的石阶。
   *   默认：台风夜，只有本堂檐下一盏灯；past：1994 年盂兰盆夜祭（提灯串、敞开的本堂、盆舞的人影、送火）。
   * ================================================================= */
  function hondo(g, q, cx, base, o) {
    o = o || {};
    var past = !!o.past, i, x;
    var wood = past ? '#3a2420' : '#4a382e', woodDk = K.shade(wood, -0.55), wood2 = K.shade(wood, 0.14), tile = past ? '#16162a' : '#363a42';
    var cols = [-370, -230, -80, 80, 230, 370];
    // 基坛
    K.poly(g, [cx - 430, base, cx + 430, base, cx + 420, base - 44, cx - 420, base - 44]);
    paint(g, q, K.lin(g, 0, base - 44, 0, base, past ? ['#4a4250', '#2a2430'] : ['#7a766e', '#4a4842']), 'rock', 0.5, 50);
    if (q.model >= 1) { g.beginPath(); for (i = 0; i <= 12; i++) { x = cx - 420 + i * 70; g.moveTo(x, base - 44); g.lineTo(x + 2, base); } g.moveTo(cx - 424, base - 22); g.lineTo(cx + 424, base - 22); strokeP(g, 'rgba(0,0,0,0.35)', 2); }
    // 缘侧（木地板）
    rectP(g, cx - 410, base - 64, 820, 20); fillP(g, K.lin(g, 0, base - 64, 0, base - 44, [wood2, woodDk]));
    // 内部（门后）
    rectP(g, cx - 380, base - 280, 760, 216); fillP(g, past ? K.lin(g, 0, base - 280, 0, base - 64, ['#a85a28', '#e8a050', '#c87a38']) : '#141210');
    if (past) { // 敞开的门里：本尊前的灯明与金色的天盖
      K.glow(g, cx, base - 170, 260, '#ffc060', 0.5);
      rectP(g, cx - 120, base - 250, 240, 16); fillP(g, '#d8a040');
      for (i = -1; i <= 1; i += 2) { K.flame(g, q, cx + i * 70, base - 120, 18, { glow: 3, a: 0.4 }); rectP(g, cx + i * 70 - 3, base - 120, 6, 40); fillP(g, '#3a2418'); }
      K.poly(g, [cx - 50, base - 90, cx + 50, base - 90, cx + 34, base - 210, cx - 34, base - 210]); fillP(g, 'rgba(90,50,20,0.55)');
    }
    // 格子门（每一间）
    for (i = 0; i < cols.length - 1; i++) {
      var x0 = cx + cols[i] + 10, x1 = cx + cols[i + 1] - 10, open = past && i >= 1 && i <= 3;
      if (open) continue;
      rectP(g, x0, base - 270, x1 - x0, 206); fillP(g, past ? 'rgba(255,210,140,0.85)' : '#d8d0c0');
      if (q.model >= 1) {
        g.beginPath();
        for (var gx = x0 + 10; gx < x1; gx += 14) { g.moveTo(gx, base - 270); g.lineTo(gx, base - 64); }
        for (var gy = base - 262; gy < base - 64; gy += 14) { g.moveTo(x0, gy); g.lineTo(x1, gy); }
        strokeP(g, past ? 'rgba(70,36,20,0.75)' : 'rgba(58,44,34,0.85)', past ? 2.5 : 3);
      }
      rectP(g, x0, base - 274, x1 - x0, 8); fillP(g, woodDk);
    }
    // 柱
    for (i = 0; i < cols.length; i++) { x = cx + cols[i]; rectP(g, x - 11, base - 300, 22, 236); fillP(g, K.lin(g, x - 11, 0, x + 11, 0, [wood2, wood, woodDk])); }
    // 贯、头贯、斗拱
    rectP(g, cx - 400, base - 300, 800, 18); fillP(g, wood2);
    rectP(g, cx - 404, base - 330, 808, 30); fillP(g, woodDk);
    if (q.model >= 1) for (i = 0; i < cols.length; i++) { x = cx + cols[i]; rectP(g, x - 26, base - 352, 52, 22); fillP(g, wood); rectP(g, x - 16, base - 366, 32, 14); fillP(g, woodDk); }
    rectP(g, cx - 410, base - 372, 820, 10); fillP(g, woodDk);
    // 匾额
    rectP(g, cx - 84, base - 326, 168, 46); fillP(g, '#1c1410'); rectP(g, cx - 78, base - 320, 156, 34); fillP(g, past ? '#3a2418' : '#241a14');
    sign(g, '鹃 川 寺', cx, base - 303, 26, past ? '#e8c070' : '#c8b070', { weight: 'bold' });
    // 屋顶：入母屋
    var ey = base - 372;
    g.beginPath();
    g.moveTo(cx - 500, ey - 32); g.quadraticCurveTo(cx - 450, ey - 4, cx - 380, ey); g.lineTo(cx + 380, ey); g.quadraticCurveTo(cx + 450, ey - 4, cx + 500, ey - 32);
    g.quadraticCurveTo(cx + 420, ey - 52, cx + 330, ey - 120); g.lineTo(cx - 330, ey - 120); g.quadraticCurveTo(cx - 420, ey - 52, cx - 500, ey - 32); g.closePath();
    fillP(g, K.lin(g, 0, ey - 120, 0, ey, [K.shade(tile, 0.15), tile, K.shade(tile, -0.4)]));
    if (q.model >= 1) { g.save(); g.clip(); g.beginPath(); for (i = -40; i <= 40; i++) { g.moveTo(cx + i * 9, ey - 120); g.lineTo(cx + i * 12.4, ey); } strokeP(g, 'rgba(0,0,0,0.3)', 2); g.restore(); }
    // 上层：山墙（妻）与屋脊
    K.poly(g, [cx - 270, ey - 116, cx + 270, ey - 116, cx + 210, ey - 230, cx - 210, ey - 230]); fillP(g, K.lin(g, 0, ey - 230, 0, ey - 116, [K.shade(tile, 0.2), tile]));
    if (q.model >= 1) { g.save(); K.poly(g, [cx - 270, ey - 116, cx + 270, ey - 116, cx + 210, ey - 230, cx - 210, ey - 230]); g.clip(); g.beginPath(); for (i = -30; i <= 30; i++) { g.moveTo(cx + i * 7, ey - 230); g.lineTo(cx + i * 9, ey - 116); } strokeP(g, 'rgba(0,0,0,0.3)', 2); g.restore(); }
    K.poly(g, [cx - 120, ey - 124, cx + 120, ey - 124, cx, ey - 214]); fillP(g, past ? '#5a3a2a' : '#5a4a3e'); // 破风
    g.beginPath(); g.moveTo(cx - 140, ey - 120); g.lineTo(cx, ey - 222); g.lineTo(cx + 140, ey - 120); strokeP(g, past ? '#a08a68' : '#8a8278', 6);
    if (q.model >= 1) { K.ellipse(g, cx, ey - 160, 16, 16); fillP(g, past ? '#d8a040' : '#8a7a50'); }
    rectP(g, cx - 220, ey - 244, 440, 16); fillP(g, K.shade(tile, -0.35));
    g.beginPath(); g.moveTo(cx - 236, ey - 230); g.quadraticCurveTo(cx - 240, ey - 262, cx - 216, ey - 268); g.lineTo(cx - 210, ey - 240); g.closePath(); fillP(g, K.shade(tile, -0.35));
    g.beginPath(); g.moveTo(cx + 236, ey - 230); g.quadraticCurveTo(cx + 240, ey - 262, cx + 216, ey - 268); g.lineTo(cx + 210, ey - 240); g.closePath(); fillP(g, K.shade(tile, -0.35));
    // 檐下的阴影
    if (q.light >= 1) { rectP(g, cx - 410, ey, 820, 60); fillP(g, K.lin(g, 0, ey, 0, ey + 60, ['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)'])); }
    // 鳄口与拉绳、赛钱箱
    K.ellipse(g, cx, ey + 34, 22, 14); fillP(g, past ? '#c89040' : '#8a7a5a');
    g.beginPath(); g.moveTo(cx, ey + 46); g.quadraticCurveTo(cx + 6, base - 160, cx - 4, base - 92); strokeP(g, past ? '#d8b070' : '#b0a080', 8);
    if (past) { g.beginPath(); g.moveTo(cx - 4, base - 120); g.lineTo(cx + 8, base - 90); strokeP(g, '#c02020', 5); }
    K.poly(g, [cx - 80, base - 64, cx + 80, base - 64, cx + 74, base - 104, cx - 74, base - 104]); fillP(g, K.lin(g, 0, base - 104, 0, base - 64, [wood2, woodDk]));
    if (q.model >= 1) { g.beginPath(); for (i = 0; i < 7; i++) { g.moveTo(cx - 70 + i * 23, base - 102); g.lineTo(cx - 70 + i * 23, base - 92); } strokeP(g, 'rgba(0,0,0,0.5)', 3); sign(g, '奉 納', cx, base - 78, 16, past ? '#e8c070' : '#c8b890'); }
    return ey;
  }
  function stoneSteps(g, q, o) {
    var n = o.n || 9, i, r = RNG(o.seed || 41);
    for (i = 0; i < n; i++) {
      var t0 = i / n, t1 = (i + 1) / n;
      var y0 = lerp(o.y0, o.y1, Math.pow(t0, 1.25)), y1 = lerp(o.y0, o.y1, Math.pow(t1, 1.25));
      var hw0 = lerp(o.w0, o.w1, t0) / 2, hw1 = lerp(o.w0, o.w1, t1) / 2, tread = (y1 - y0) * 0.42;
      // 踏面
      K.poly(g, [o.cx - hw0, y0, o.cx + hw0, y0, o.cx + hw1, y0 + tread, o.cx - hw1, y0 + tread]);
      paint(g, q, K.lin(g, 0, y0, 0, y0 + tread, [o.tread, K.shade(o.tread, -0.15)]), 'rock', 0.5, 50);
      // 蹴上
      K.poly(g, [o.cx - hw1, y0 + tread, o.cx + hw1, y0 + tread, o.cx + hw1, y1, o.cx - hw1, y1]);
      paint(g, q, K.lin(g, 0, y0 + tread, 0, y1, [o.riser, K.shade(o.riser, -0.35)]), 'rock', 0.5, 50);
      if (q.model >= 1) { // 石块的缝与边角的青苔
        g.beginPath(); var nb = 3 + (i % 2); for (var k = 1; k < nb; k++) { var bx = o.cx - hw1 + (2 * hw1) * (k / nb + r.range(-0.05, 0.05)); g.moveTo(bx, y0 + tread); g.lineTo(bx, y1); } strokeP(g, 'rgba(0,0,0,0.35)', 2);
        if (o.moss) { K.blob(g, o.cx - hw1 + 20, y0 + tread * 0.5, 26 + i * 3, o.moss, 0.5); K.blob(g, o.cx + hw1 - 30, y0 + tread * 0.6, 20 + i * 3, o.moss, 0.4); }
        if (o.wet && q.light >= 1) { g.beginPath(); g.moveTo(o.cx - hw0 + 6, y0 + 2); g.lineTo(o.cx + hw0 - 6, y0 + 2); strokeP(g, o.wet, 2); }
      }
    }
  }

  function drawTemple(g, q, v) {
    var past = v === 'past', i, r;
    var CX = 1000, BASE = 690;
    // ---- 天空与山 ----
    if (past) {
      skyField(g, q, { h: 560, pal: SKY_NIGHT94, gx: 0.22, gy: 0.14, gs: 0.4, gw: 0.12, cover: 0.32, seed: 301, stars: 220 });
      K.glow(g, 520, 80, 200, '#c8c0f0', 0.3); K.ellipse(g, 520, 80, 30, 30); fillP(g, K.rad(g, 514, 74, 0, 32, [[0, '#fffbe8'], [0.8, '#efe6c8'], [1, '#d8cca8']]));
    } else {
      skyField(g, q, { h: 560, pal: SKY_STORM, gx: 0.5, gy: 0.1, gs: 0.3, cover: 0.8, slant: 0.5, seed: 302 });
      rainVeil(g, q, 0, 0, W, 520, 0.06, 303, 0.35);
    }
    var mp = mount(g, q, { base: 380, h: 140, amp: 26, seed: 304, color: past ? '#0c0e22' : '#3a464c', waves: 1.2, ph: 1.0 });
    cedarRidge(g, q, mp, { h: 70, step: 14, rows: 3, color: past ? '#070816' : '#26322e', seed: 305 });
    // 本堂后面的杉林
    r = RNG(306);
    var nT = K.byModel(q, 6, 10, 14);
    for (i = 0; i < nT; i++) { var tx = lerp(-40, 1960, i / (nT - 1)) + r.range(-40, 40); sugi(g, q, tx, 560, r.range(380, 480), { seed: 307 + i, col: past ? '#090a18' : '#1e2a26', bark: past ? '#141010' : '#3a2a22', lit: past ? '#161632' : '#3a4a44', wet: !past }); }
    // 境内边上的绿篱
    r = RNG(318);
    for (i = 0; i < K.byModel(q, 10, 20, 30); i++) K.blob(g, r() * W, r.range(570, 630), r.range(50, 90), past ? '#0a0a16' : mixc('#24342a', '#3a4a34', r()), 0.95);
    if (!past) haze(g, 0, 160, W, 440, '#7a848a', 0, 0.35);
    // ---- 地面（境内） ----
    K.poly(g, [-20, 640, W + 20, 640, W + 20, H, -20, H]); paint(g, q, K.lin(g, 0, 640, 0, H, past ? ['#2a2432', '#120e18'] : ['#5a5a56', '#3a3a36']), 'noise', 0.5, 70);
    if (q.model >= 1) { r = RNG(308); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 200, 420); i++) { var px = r() * W, py = r.range(650, 780), pr = 1 + (py - 640) / 80; g.moveTo(px + pr, py); g.arc(px, py, pr, 0, TAU); } fillP(g, past ? 'rgba(160,130,140,0.25)' : 'rgba(170,170,164,0.35)'); }
    // ---- 本堂 ----
    hondo(g, q, CX, BASE, { past: past });
    if (!past) { // 檐下的一盏电灯
      g.beginPath(); g.moveTo(CX - 180, BASE - 366); g.lineTo(CX - 180, BASE - 340); strokeP(g, '#100c0a', 2);
      K.poly(g, [CX - 196, BASE - 340, CX - 164, BASE - 340, CX - 170, BASE - 330, CX - 190, BASE - 330]); fillP(g, '#2a2420');
      bulbGlow(g, q, CX - 180, BASE - 326, 120, '#ffc070', 0.35);
    } else { // 檐下一排提灯
      for (i = 0; i < 9; i++) { var lx = CX - 400 + i * 100; chochin(g, q, lx, BASE - 330, 30, 42, { col: i % 2 ? '#f6b050' : '#f8c870', sl: 14, mark: '#c02818' }); }
    }
    // ---- 钟楼（右） ----
    shoro(g, q, 1680, 640, 1.55, { lit: past, clear: !past });
    if (!past && q.light >= 1) { g.save(); K.poly(g, [1440, 120, 1940, 120, 1940, 650, 1440, 650]); g.clip(); haze(g, 1400, 300, 560, 360, '#8a949a', 0, 0.3); g.restore(); }
    // ---- 左：参天杉与石灯笼 ----
    sugi(g, q, 90, 960, 1500, { seed: 310, col: past ? '#0a0a18' : '#1e2a26', bark: past ? '#2a1c1c' : '#5a4232', cb: 0.62, tw: 0.026, wf: 0.13, wet: !past, lit: past ? '#20203a' : '#3a4a44' });
    sugi(g, q, 330, 860, 1300, { seed: 311, col: past ? '#0c0c1c' : '#24302c', bark: past ? '#2e2020' : '#6a4c3a', cb: 0.62, tw: 0.024, wf: 0.12, wet: !past, lit: past ? '#20203a' : '#3e4e48' });
    if (q.light >= 1) { K.contact(g, 330, 864, 90, 14, 0.6); K.contact(g, 90, 964, 110, 16, 0.6); }
    // 注连绳（绕在大杉上）
    g.beginPath(); g.moveTo(330 - 31, 600); g.quadraticCurveTo(330, 616, 330 + 31, 600); strokeP(g, past ? '#c8b070' : '#7a6a4a', 7);
    if (q.model >= 1) { for (i = 0; i < 3; i++) { var zx = 312 + i * 18; K.poly(g, [zx - 5, 610, zx + 5, 610, zx + 7, 640, zx - 1, 634, zx + 3, 650, zx - 5, 646]); fillP(g, past ? '#f4ecd8' : '#a8a094'); } }
    stoneLantern(g, q, 360, 840, 0.92, past, past ? 0.35 : 0.1);
    // ---- 盂兰盆：提灯串、盆舞、送火 ----
    if (past) {
      lanternString(g, q, 330, 440, 1530, 470, 70, K.byModel(q, 8, 12, 16), { s: 0.9, mark: '#c02818' });
      lanternString(g, q, 330, 520, 960, 560, 30, K.byModel(q, 4, 6, 8), { s: 0.7 });
      lanternString(g, q, 1040, 560, 1560, 520, 30, K.byModel(q, 4, 6, 8), { s: 0.7 });
      r = RNG(312);
      var dc = K.byModel(q, 6, 10, 14);
      for (i = 0; i < dc; i++) {
        var dx = lerp(540, 1460, i / (dc - 1)) + r.range(-14, 14), db = 760 + r.range(-6, 6);
        if (dx > 820 && dx < 1180) db = 730 + r.range(-4, 4);
        dancer(g, dx, db, 0.42 + r.range(-0.03, 0.03), i, '#0a0612');
      }
      if (q.light >= 1) K.pool(g, CX, 760, 620, 60, '#ff9a40', 0.18);
      bonfire(g, q, 610, 790, 0.6, 313);
    }
    // ---- 前景：石阶 ----
    var ground = [-20, 760, 700, 742, 1300, 742, W + 20, 770, W + 20, H, -20, H];
    K.poly(g, ground); paint(g, q, K.lin(g, 0, 740, 0, H, past ? ['#1a1622', '#0a080e'] : ['#3a4436', '#22281e']), 'noise', 0.5, 70);
    if (q.model >= 1) { r = RNG(314); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 80, 160); i++) { var gx2 = r() * W, gy2 = r.range(770, H); if (Math.abs(gx2 - 960) < 200 + (gy2 - 720) * 0.2) continue; var gl = r.range(8, 22) * (gy2 / 800); g.moveTo(gx2 - gl * 0.4, gy2 - gl * 0.8); g.lineTo(gx2, gy2); g.lineTo(gx2 + 2, gy2 - gl); } strokeP(g, past ? 'rgba(30,26,46,0.9)' : 'rgba(70,90,60,0.9)', 2); }
    // 石阶两侧的袖石墙
    K.poly(g, [820, 726, 870, 726, 740, H, 640, H]); paint(g, q, past ? '#2a2632' : '#5a5a54', 'rock', 0.5, 50);
    K.poly(g, [1080, 726, 1130, 726, 1280, H, 1180, H]); paint(g, q, past ? '#2a2632' : '#5a5a54', 'rock', 0.5, 50);
    stoneSteps(g, q, { cx: 960, y0: 726, y1: H + 4, w0: 230, w1: 470, n: 7, seed: 315, tread: past ? '#4a4452' : '#86847c', riser: past ? '#2a2632' : '#54524c', moss: past ? '#1e2a24' : '#3e5a30', wet: past ? null : 'rgba(210,220,230,0.35)' });
    if (past && q.light >= 1) { K.poly(g, [845, 726, 1075, 726, 1195, H, 725, H]); fillP(g, K.lin(g, 0, 726, 0, H, ['rgba(255,150,70,0.2)', 'rgba(0,0,0,0.35)'])); }
    if (!past) {
      rainVeil(g, q, 0, 300, W, 780, 0.035, 317, 0.4);
    }
    finish(g, q, { vig: past ? 0.45 : 0.3 });
  }

  DM.HDBG.def('temple', {
    outdoor: true,
    draw: function (g, q, v) { drawTemple(g, q, v || ''); },
    lights: function (v) {
      if (v === 'past') return [
        { x: 1000, y: 520, r: 520, color: '#ffb050', i: 0.35, flicker: 0.06, kind: 'lamp' },
        { x: 610, y: 750, r: 220, color: '#ff8a30', i: 0.5, flicker: 0.25, kind: 'fire' },
        { x: 360, y: 595, r: 140, color: '#ffb050', i: 0.4, flicker: 0.1, kind: 'lamp' },
        { x: 1680, y: 360, r: 260, color: '#ffa040', i: 0.3, flicker: 0.08, kind: 'lamp' }];
      return [{ x: 820, y: 364, r: 200, color: '#ffc070', i: 0.3, flicker: 0.05, kind: 'lamp' }];
    },
    key: function (v) { return v === 'past' ? { x: 0.5, color: '#ffb070', amb: '#1c1a34', rim: 0.5 } : { x: 0.45, color: '#d0d4d8', amb: '#5a6066', rim: 0.3 }; }
  });

  /* =================================================================
   * 锯木厂址 sawmill：1999 年关闭的锯木厂。半塌的木棚（右半边的屋顶塌了下来），
   * 正中是生锈的圆锯台，棚梁上吊着一盏灯；左前方是发黑的原木堆，右下是疯长的杂草。
   *   默认：台风夜的废墟；past：1994 年夏夜，棚子完好，那一盏灯亮着。
   * ================================================================= */
  function drawSawmill(g, q, v) {
    var past = v === 'past', i, r, x;
    var wood = past ? '#5a4232' : '#5e5046', woodDk = K.shade(wood, -0.55), woodLt = K.shade(wood, 0.15);
    // ---- 天空、远山、杉林 ----
    if (past) skyField(g, q, { h: 560, pal: SKY_NIGHT94, gx: 0.85, gy: 0.12, gs: 0.35, gw: 0.12, cover: 0.25, seed: 401, stars: 200 });
    else { skyField(g, q, { h: 560, pal: SKY_STORM, gx: 0.78, gy: 0.18, gs: 0.4, cover: 0.8, slant: 0.5, seed: 402 }); rainVeil(g, q, 0, 0, W, 500, 0.06, 403, 0.35); }
    var mp = mount(g, q, { base: 420, h: 160, amp: 30, seed: 404, color: past ? '#0c0e22' : '#3a464c', waves: 1.4, ph: 0.6 });
    cedarRidge(g, q, mp, { h: 90, step: 16, rows: 3, color: past ? '#07081a' : '#24302c', seed: 405 });
    r = RNG(418);
    for (i = 0; i < 5; i++) { var stx = [60, 250, 1560, 1730, 1880][i]; sugi(g, q, stx, 760, r.range(420, 520), { seed: 419 + i, col: past ? '#08091a' : '#22302a', bark: past ? '#141010' : '#3a2a22', lit: past ? '#141430' : '#3a4a42', wet: !past }); }
    if (!past) haze(g, 0, 260, W, 480, '#7a848a', 0, 0.35);
    // ---- 地面 ----
    var gnd = [-20, 740, W + 20, 740, W + 20, H, -20, H];
    K.poly(g, gnd); paint(g, q, K.lin(g, 0, 740, 0, H, past ? ['#3a3030', '#1a1416'] : ['#5a5248', '#3a342e']), 'rock', 0.5, 70);
    // ---- 木棚 ----
    var SX0 = 420, SX1 = 1430, EAVE = 300, BACK = 200, FLOOR = 790, BFLOOR = 720;
    // 棚内深处（后墙与地面）
    K.poly(g, [SX0 + 40, BACK + 20, SX1 - 40, BACK + 20, SX1 - 40, BFLOOR, SX0 + 40, BFLOOR]); paint(g, q, K.lin(g, 0, BACK, 0, BFLOOR, [K.shade(woodDk, -0.3), woodDk]), 'wood', 0.5, 80, 1, 1, PI / 2);
    if (q.model >= 1) { g.beginPath(); for (x = SX0 + 40; x < SX1 - 40; x += 34) { g.moveTo(x, BACK + 20); g.lineTo(x, BFLOOR); } strokeP(g, 'rgba(0,0,0,0.45)', 2); }
    if (!past && q.model >= 1) { // 后墙上掉了板子的缝，透出外面的暗光
      r = RNG(406); for (i = 0; i < 5; i++) { var bx = r.range(SX0 + 80, SX1 - 120); rectP(g, bx, r.range(260, 420), 26, r.range(80, 200)); fillP(g, 'rgba(150,160,170,0.45)'); }
    }
    K.poly(g, [SX0 + 40, BFLOOR, SX1 - 40, BFLOOR, SX1, FLOOR, SX0, FLOOR]); paint(g, q, past ? '#4a3c34' : '#46403a', 'rock', 0.5, 60);
    if (q.light >= 1) K.ao(g, SX0 + 40, BACK + 20, SX1 - SX0 - 80, BFLOOR - BACK - 20, 80, 0.5, 'tlr');
    if (past) { // 地上的锯末
      r = RNG(407); for (i = 0; i < K.byModel(q, 4, 10, 16); i++) K.blob(g, r.range(700, 1200), r.range(730, 800), r.range(30, 70), '#c8a070', 0.35);
    }
    // 屋顶（单坡，向前低）：从下面看得见椽子
    var collapse = !past;
    var roofUnder = [SX0 - 40, EAVE, SX1 + 40, EAVE, SX1 - 10, BACK, SX0 + 10, BACK];
    g.save();
    if (collapse) { // 右边塌了一块：用 evenodd 挖掉
      g.beginPath(); g.moveTo(roofUnder[0], roofUnder[1]); for (i = 2; i < 8; i += 2) g.lineTo(roofUnder[i], roofUnder[i + 1]); g.closePath();
      g.moveTo(1080, EAVE + 2); g.lineTo(1150, 236); g.lineTo(1260, 196); g.lineTo(1400, 210); g.lineTo(1470, EAVE + 2); g.closePath();
      g.clip('evenodd');
    }
    K.poly(g, roofUnder); fillP(g, K.lin(g, 0, BACK, 0, EAVE, [K.shade(woodDk, -0.4), woodDk]));
    if (q.model >= 1) { g.beginPath(); for (i = 0; i <= 16; i++) { var tt = i / 16; g.moveTo(lerp(SX0 - 40, SX1 + 40, tt), EAVE); g.lineTo(lerp(SX0 + 10, SX1 - 10, tt), BACK); } strokeP(g, K.shade(wood, -0.2), 7); }
    g.restore();
    // 屋檐的铁皮边
    if (collapse) {
      K.poly(g, [SX0 - 50, EAVE - 18, 1084, EAVE - 18, 1084, EAVE + 8, SX0 - 50, EAVE + 8]); fillP(g, K.lin(g, 0, EAVE - 18, 0, EAVE + 8, ['#5a5a58', '#2a2a28']));
      if (q.model >= 1) { g.beginPath(); for (x = SX0 - 46; x < 1084; x += 12) { g.moveTo(x, EAVE - 18); g.lineTo(x, EAVE + 8); } strokeP(g, 'rgba(0,0,0,0.3)', 2); r = RNG(408); g.beginPath(); for (i = 0; i < 26; i++) { var rx2 = r.range(SX0 - 40, 1080); g.moveTo(rx2, EAVE - 16); g.lineTo(rx2 + r.range(-2, 2), EAVE + r.range(0, 8)); } strokeP(g, 'rgba(120,56,20,0.45)', 4); }
      // 塌下来的屋顶：折断的椽子与垂下的铁皮
      // 断掉的椽子先画（在铁皮后面）
      g.beginPath(); g.moveTo(1150, 236); g.lineTo(1250, 700); g.moveTo(1400, 212); g.lineTo(1470, 640); strokeP(g, woodDk, 12);
      // 塌下来的几张波纹铁皮：上端还挂在檐上，下端斜插在地上
      var sheets = [[1090, EAVE - 14, 1200, EAVE - 18, 1230, 700, 1110, 680, 0.6], [1210, EAVE - 20, 1330, EAVE - 26, 1360, 640, 1250, 720, 0.4], [1330, EAVE - 26, 1450, EAVE - 32, 1490, 560, 1390, 600, 0.7]];
      r = RNG(409);
      for (i = 0; i < sheets.length; i++) {
        var sh = sheets[i], jag = [sh[0], sh[1], sh[2], sh[3], sh[4], sh[5]];
        for (var jj = 1; jj < 6; jj++) jag.push(lerp(sh[4], sh[6], jj / 6), lerp(sh[5], sh[7], jj / 6) + r.range(-16, 16));
        jag.push(sh[6], sh[7]);
        K.poly(g, jag); paint(g, q, K.lin(g, sh[0], sh[1], sh[6], sh[7], ['#7a7874', '#4a4846', '#2e2c2a']), 'metal', 0.5, 60);
        if (q.model >= 1) {
          g.save(); K.poly(g, jag); g.clip(); g.beginPath();
          for (var kk = 0; kk <= 10; kk++) { var tt2 = kk / 10; g.moveTo(lerp(sh[0], sh[2], tt2), lerp(sh[1], sh[3], tt2)); g.lineTo(lerp(sh[6], sh[4], tt2), lerp(sh[7], sh[5], tt2)); }
          strokeP(g, 'rgba(0,0,0,0.3)', 3);
          g.beginPath(); for (kk = 0; kk < 8; kk++) { var ux = lerp(sh[0], sh[2], r()), uy = lerp(sh[1], sh[3], 0.5) + r.range(10, 200); g.moveTo(ux, uy); g.lineTo(ux + r.range(4, 14), uy + r.range(60, 160)); } strokeP(g, 'rgba(120,56,20,0.4)', 5);
          g.restore();
        }
        if (q.light >= 1) K.contact(g, (sh[4] + sh[6]) / 2, Math.max(sh[5], sh[7]) + 6, 80, 10, 0.4);
      }
      g.beginPath(); g.moveTo(1300, 206); g.lineTo(1250, 520); strokeP(g, woodDk, 14); g.beginPath(); g.moveTo(1300, 206); g.lineTo(1250, 520); strokeP(g, wood, 5);
      // 从塌口漏进来的冷光
      if (q.light >= 1) K.shaft(g, [1140, 230, 1400, 206, 1260, 760, 900, 760], '#b8c8d8', 0.1, 1260, 220, 1100, 760);
    } else {
      K.poly(g, [SX0 - 50, EAVE - 18, SX1 + 50, EAVE - 18, SX1 + 50, EAVE + 8, SX0 - 50, EAVE + 8]); fillP(g, K.lin(g, 0, EAVE - 18, 0, EAVE + 8, ['#8a8680', '#4a4640']));
      if (q.model >= 1) { g.beginPath(); for (x = SX0 - 46; x < SX1 + 50; x += 12) { g.moveTo(x, EAVE - 18); g.lineTo(x, EAVE + 8); } strokeP(g, 'rgba(0,0,0,0.25)', 2); }
    }
    // 柱
    var posts = past ? [SX0, 700, 1140, SX1] : [SX0, 700, 1140];
    for (i = 0; i < posts.length; i++) { x = posts[i]; K.poly(g, [x - 13, EAVE + 6, x + 13, EAVE + 6, x + 14, FLOOR, x - 14, FLOOR]); paint(g, q, K.lin(g, x - 14, 0, x + 14, 0, [woodLt, wood, woodDk]), 'wood', 0.5, 60, 1, 1, PI / 2); }
    if (!past) { K.poly(g, [SX1 - 10, 500, SX1 + 16, 504, SX1 + 30, FLOOR, SX1 + 4, FLOOR]); paint(g, q, K.lin(g, SX1, 0, SX1 + 30, 0, [woodLt, woodDk]), 'wood', 0.5, 60); } // 断了的柱
    // 横梁（灯挂在这里）
    rectP(g, SX0 - 20, EAVE + 6, (past ? SX1 + 20 : 1100) - SX0 + 20, 22); fillP(g, K.lin(g, 0, EAVE + 6, 0, EAVE + 28, [woodLt, woodDk]));
    // ---- 圆锯台 ----
    var TX0 = 810, TX1 = 1110, TY = 610, BC = 960;
    // 台腿与电机
    g.beginPath(); g.moveTo(TX0 + 20, TY + 20); g.lineTo(TX0 + 10, 730); g.moveTo(TX1 - 20, TY + 20); g.lineTo(TX1 - 10, 730); g.moveTo(TX0 + 60, TY + 20); g.lineTo(TX0 + 54, 716); g.moveTo(TX1 - 60, TY + 20); g.lineTo(TX1 - 54, 716); strokeP(g, past ? '#3a3a40' : '#2a1e18', 12);
    rectP(g, 900, 650, 120, 60); fillP(g, K.lin(g, 0, 650, 0, 710, past ? ['#4a6a5a', '#2a3a32'] : ['#3a3028', '#1e1612'])); // 电机
    if (q.model >= 1) { g.beginPath(); g.moveTo(940, 650); g.lineTo(BC, TY + 6); g.moveTo(1000, 650); g.lineTo(BC + 10, TY + 6); strokeP(g, '#141010', 5); }
    if (q.light >= 1) K.contact(g, BC, 732, 200, 18, 0.55);
    // 锯片（上半露在台面上）
    var R0 = 104;
    g.save(); rectP(g, BC - R0 - 20, TY - R0 - 20, 2 * R0 + 40, R0 + 22); g.clip();
    g.beginPath();
    for (i = 0; i <= 60; i++) { var a = PI + i / 60 * PI, rr2 = R0 + (i % 2 ? 0 : 10); g.lineTo(BC + Math.cos(a) * rr2, TY + Math.sin(a) * rr2); }
    g.closePath();
    fillP(g, past ? K.rad(g, BC - 30, TY - 60, 0, R0 * 1.2, [[0, '#e8ecf0'], [0.5, '#9aa2aa'], [1, '#5a6068']]) : K.rad(g, BC - 20, TY - 50, 0, R0 * 1.2, [[0, '#8a5a3a'], [0.5, '#6a3a1e'], [1, '#3a2010']]));
    if (q.model >= 1) {
      K.ellipse(g, BC, TY, 22, 22); fillP(g, past ? '#4a5058' : '#2a1a10');
      g.beginPath(); for (i = 1; i < 4; i++) { g.moveTo(BC + R0 * 0.3 * i, TY); g.arc(BC, TY, R0 * 0.3 * i, 0, TAU); } strokeP(g, past ? 'rgba(255,255,255,0.15)' : 'rgba(30,14,6,0.3)', 1.5);
      if (!past) { r = RNG(410); for (i = 0; i < 10; i++) { var ra = r.range(PI, TAU), rd = r.range(0.2, 0.95) * R0; K.blob(g, BC + Math.cos(ra) * rd, TY + Math.sin(ra) * rd, r.range(6, 18), '#a0501a', 0.45); } }
      else { g.save(); g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(BC, TY, R0 * 0.75, PI * 1.15, PI * 1.45); strokeP(g, 'rgba(255,240,210,0.5)', 4); g.restore(); }
    }
    g.restore();
    // 台面
    K.poly(g, [TX0 - 20, TY + 4, TX1 + 20, TY + 4, TX1, TY - 14, TX0, TY - 14]); fillP(g, past ? '#7a6a5a' : '#5a4a3e');
    rectP(g, TX0 - 20, TY + 4, TX1 - TX0 + 40, 18); fillP(g, past ? '#4a3e34' : '#3a2e26');
    K.poly(g, [BC - R0 - 8, TY - 14, BC + R0 + 8, TY - 14, BC + R0 + 8, TY - 10, BC - R0 - 8, TY - 10]); fillP(g, 'rgba(0,0,0,0.5)');
    if (past) { // 台上的一段木料与锯末
      K.poly(g, [TX0 + 10, TY - 14, TX0 + 120, TY - 14, TX0 + 120, TY - 38, TX0 + 10, TY - 38]); fillP(g, K.lin(g, 0, TY - 38, 0, TY - 14, ['#d8b080', '#a07850']));
      K.ellipse(g, TX0 + 10, TY - 26, 6, 12); fillP(g, '#e8c898');
      K.blob(g, BC + 60, TY - 16, 40, '#e0c090', 0.4);
    }
    // ---- 吊灯 ----
    var LX = 1080, LY = 284;
    g.beginPath(); g.moveTo(LX, EAVE + 26); g.lineTo(LX, LY - 18); strokeP(g, '#100c0a', 2);
    if (past) {
      K.poly(g, [LX - 34, LY + 8, LX + 34, LY + 8, LX + 10, LY - 18, LX - 10, LY - 18]); fillP(g, K.lin(g, 0, LY - 18, 0, LY + 8, ['#3a4a3a', '#1a2a1a']));
      K.ellipse(g, LX, LY + 12, 10, 10); fillP(g, '#fff8e0');
      if (q.light >= 1) {
        K.shaft(g, [LX - 30, LY + 10, LX + 30, LY + 10, LX + 200, 760, LX - 330, 760], '#ffd090', 0.16, LX, LY, LX, 760);
        K.pool(g, BC + 40, 700, 300, 50, '#ffc070', 0.25);
      }
      bulbGlow(g, q, LX, LY + 12, 200, '#ffc070', 0.6);
      if (q.model >= 1) { r = RNG(411); g.save(); g.globalCompositeOperation = 'lighter'; for (i = 0; i < 6; i++) { var mx = LX + r.range(-60, 60), my = LY + r.range(-30, 60); K.ellipse(g, mx, my, 3, 2); fillP(g, 'rgba(255,240,200,0.6)'); } g.restore(); } // 飞蛾
    } else { // 歪着的灯罩、碎了的灯泡
      g.save(); g.translate(LX, LY); g.rotate(0.25);
      K.poly(g, [-34, 8, 34, 8, 10, -18, -10, -18]); fillP(g, K.lin(g, 0, -18, 0, 8, ['#3a2a20', '#1a1410']));
      K.ellipse(g, 0, 12, 9, 7); fillP(g, 'rgba(90,100,110,0.6)'); g.beginPath(); g.moveTo(-4, 10); g.lineTo(2, 16); g.lineTo(6, 12); strokeP(g, 'rgba(200,210,220,0.5)', 1.5);
      g.restore();
    }
    // ---- 左前：原木堆 ----
    r = RNG(412);
    var LB = 940, rowsL = [[0, 7, 64], [1, 6, 60], [2, 5, 56], [3, 3, 52]];
    for (var j = 0; j < rowsL.length; j++) {
      var nr = rowsL[j][1], lr = rowsL[j][2];
      for (i = 0; i < nr; i++) {
        var cx2 = 40 + (j * 0.5 + i) * 2 * lr * 0.92 + r.range(-6, 6), cy2 = LB - lr - j * lr * 1.65 + r.range(-4, 4), rr3 = lr * r.range(0.85, 1.05);
        if (cx2 > 650) continue;
        // 侧面（往后延伸的圆木身）
        K.ellipse(g, cx2, cy2, rr3, rr3 * 0.96);
        fillP(g, past ? K.rad(g, cx2 - rr3 * 0.2, cy2 - rr3 * 0.2, 0, rr3, [[0, '#a88c64'], [0.7, '#806040'], [0.88, '#5a3e26'], [1, '#22140a']]) : K.rad(g, cx2 - rr3 * 0.2, cy2 - rr3 * 0.2, 0, rr3, [[0, '#5a4e40'], [0.7, '#463c30'], [0.9, '#2a2219'], [1, '#14100a']]));
        if (q.model >= 1) {
          g.beginPath(); for (var k = 1; k < 4; k++) { g.moveTo(cx2 + rr3 * k / 4, cy2); ellArc(g, cx2, cy2, rr3 * k / 4, rr3 * k / 4 * 0.96, 0, 0, TAU); } strokeP(g, past ? 'rgba(120,80,40,0.35)' : 'rgba(0,0,0,0.35)', 1.5);
          if (!past) { K.blob(g, cx2 + r.range(-0.4, 0.4) * rr3, cy2 + rr3 * 0.5, rr3 * 0.5, '#2a3a24', 0.5); }
          else if (q.light >= 1) { g.beginPath(); g.moveTo(cx2 - rr3 * 0.8, cy2 - rr3 * 0.5); ellArc(g, cx2, cy2, rr3 * 0.98, rr3 * 0.94, 0, PI * 1.1, PI * 1.6); strokeP(g, 'rgba(255,220,160,0.35)', 2); }
        }
      }
    }
    if (q.light >= 1) K.contact(g, 330, 946, 340, 24, 0.6);
    // ---- 右下：杂草 ----
    var wc = past ? '#1a2418' : '#3a4a30';
    reeds(g, q, 1180, W + 20, H + 20, past ? 900 : 800, { seed: 413, n: past ? 0.6 : 1.1, col: wc, lean: past ? 0.05 : 0.35, plume: past ? '#3a3a2a' : '#7a7a5a' });
    if (q.model >= 1) { // 宽叶的野草
      r = RNG(414);
      for (i = 0; i < K.byModel(q, 0, 14, 26); i++) {
        var wx = r.range(1200, 1920), wy = r.range(900, H), wl = r.range(40, 90);
        for (k = 0; k < 4; k++) { var aa = -PI / 2 + (k - 1.5) * 0.45 + (past ? 0 : 0.3); g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + Math.cos(aa) * wl * 0.6 - 10, wy + Math.sin(aa) * wl * 0.6, wx + Math.cos(aa) * wl, wy + Math.sin(aa) * wl + 10); g.quadraticCurveTo(wx + Math.cos(aa) * wl * 0.5 + 10, wy + Math.sin(aa) * wl * 0.5, wx, wy); fillP(g, mixc(wc, past ? '#3a5a30' : '#5a7a40', r() * 0.7)); }
      }
    }
    if (!past) { // 前景的雨痕与地上的积水
      puddle(g, q, 1000, 930, 220, 26, { far: 'rgba(150,160,170,0.6)', near: 'rgba(50,48,44,0.55)', seed: 415, rip: 'rgba(180,190,200,0.1)' });
      rainVeil(g, q, 0, 300, W, 780, 0.04, 416, 0.4);
    } else if (q.model >= 1) { // 萤火
      r = RNG(417); g.save(); g.globalCompositeOperation = 'lighter';
      for (i = 0; i < K.byModel(q, 0, 10, 18); i++) { var fx = r.range(1200, 1900), fy = r.range(760, 1000); K.glow(g, fx, fy, 14, '#d8ff90', 0.5); K.ellipse(g, fx, fy, 2, 2); fillP(g, '#f0ffc8'); }
      g.restore();
    }
    finish(g, q, { vig: past ? 0.5 : 0.32 });
  }

  DM.HDBG.def('sawmill', {
    outdoor: true,
    draw: function (g, q, v) { drawSawmill(g, q, v || ''); },
    lights: function (v) {
      if (v === 'past') return [{ x: 1080, y: 296, r: 420, color: '#ffc070', i: 0.55, flicker: 0.04, kind: 'lamp' }];
      return [];
    },
    key: function (v) { return v === 'past' ? { x: 0.56, color: '#ffc070', amb: '#1c1a30', rim: 0.45 } : { x: 0.66, color: '#c8d0d8', amb: '#4a5056', rim: 0.3 }; }
  });

  /* =================================================================
   * 无缘墓 graves：外墙内侧的一角。一排小小的无名墓碑（河石、小石柱），右边一座合葬碑；
   * 碑前的空瓶里插着几朵白色的雏菊；墙头的看守塔。雨中的阴天。
   * ================================================================= */
  function daisy(g, q, x, y, s, o) {
    o = o || {};
    var n = 14, i, petal = o.petal || '#f8f6ee';
    if (o.stem !== false) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (o.bend || 6) * s, y + 30 * s, x + (o.bend || 6) * s * 0.5, y + (o.len || 60) * s); strokeP(g, o.stemCol || '#5a7a3a', 2.4 * s); }
    g.save(); g.translate(x, y); if (o.tilt) g.scale(1, o.tilt);
    for (i = 0; i < n; i++) { g.save(); g.rotate(i / n * TAU); K.ellipse(g, 0, -10 * s, 3.2 * s, 9 * s); fillP(g, i % 2 ? petal : K.shade(petal, -0.06)); g.restore(); }
    K.ellipse(g, 0, 0, 5 * s, 5 * s); fillP(g, K.rad(g, -1.5 * s, -1.5 * s, 0, 5 * s, [[0, '#ffe680'], [1, '#d8a020']]));
    g.restore();
  }
  function smallStone(g, q, x, base, w, h, kind, o) {
    o = o || {};
    var st = o.col || '#6a6862', lt = K.shade(st, 0.18), dk = K.shade(st, -0.45), tilt = o.tilt || 0;
    g.save(); g.translate(x, base); g.rotate(tilt);
    if (kind === 0) { // 圆顶的小石碑
      g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h + w * 0.35); g.quadraticCurveTo(-w / 2, -h, 0, -h); g.quadraticCurveTo(w / 2, -h, w / 2, -h + w * 0.35); g.lineTo(w / 2, 0); g.closePath();
    } else if (kind === 1) { // 河石
      g.beginPath(); g.moveTo(-w / 2, 0); g.quadraticCurveTo(-w * 0.6, -h * 0.8, -w * 0.1, -h); g.quadraticCurveTo(w * 0.55, -h * 0.95, w / 2, 0); g.closePath();
    } else { // 方柱（尖头）
      g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h + w * 0.25); g.lineTo(0, -h); g.lineTo(w / 2, -h + w * 0.25); g.lineTo(w / 2, 0); g.closePath();
    }
    paint(g, q, K.lin(g, -w / 2, -h, w / 2, 0, [lt, st, dk]), 'rock', 0.55, 40);
    if (q.model >= 1) {
      g.save(); g.clip();
      K.blob(g, -w * 0.2, -h * 0.05, w * 0.5, '#3e5a30', 0.6); // 青苔
      rectP(g, -w / 2, -h, w, h); fillP(g, K.lin(g, 0, -h, 0, 0, ['rgba(200,210,220,0.1)', 'rgba(0,0,0,0)', 'rgba(10,14,10,0.4)'])); // 湿
      if (kind !== 1) { rectP(g, w * 0.22, -h, w * 0.28, h); fillP(g, 'rgba(0,0,0,0.22)'); }
      g.restore();
    }
    g.restore();
    if (q.light >= 1) K.contact(g, x + 4, base + 2, w * 0.7, w * 0.12, 0.5);
  }
  function drawGraves(g, q) {
    var i, r;
    skyField(g, q, { h: 420, pal: SKY_STORM, gx: 0.3, gy: 0.2, gs: 0.35, cover: 0.8, slant: 0.5, seed: 501 });
    rainVeil(g, q, 0, 0, W, 400, 0.06, 502, 0.35);
    // ---- 看守塔（右上，墙后升起） ----
    var TX = 1740;
    K.poly(g, [TX - 100, 640, TX + 100, 640, TX + 86, 210, TX - 86, 210]);
    bricks(g, q, { xn: TX - 100, yn0: 210, yn1: 640, xf: TX + 100, yf0: 210, yf1: 640, nx: 8, ny: 24, seed: 503, wet: 0.8, col: '#7a3828', dk: '#4e2216', lt: '#8e4834', mortar: '#4a3c36', vary: 0.7, efflo: false, light: K.lin(g, TX - 100, 0, TX + 100, 0, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.3)']) });
    // 塔顶的瞭望室
    rectP(g, TX - 128, 200, 256, 20); fillP(g, '#5a5650');
    rectP(g, TX - 118, 70, 236, 130); fillP(g, K.lin(g, TX - 118, 0, TX + 118, 0, ['#8a847a', '#6a645c', '#4a4640']));
    for (i = 0; i < 3; i++) { var wx = TX - 100 + i * 74; rectP(g, wx, 96, 52, 70); fillP(g, K.lin(g, 0, 96, 0, 166, ['#5a646c', '#2a3034'])); if (q.model >= 1) { g.beginPath(); for (var bb = 1; bb < 4; bb++) { g.moveTo(wx + bb * 13, 96); g.lineTo(wx + bb * 13, 166); } strokeP(g, '#1a1a1a', 2.5); } }
    K.poly(g, [TX - 150, 76, TX + 150, 76, TX, 8]); fillP(g, K.lin(g, 0, 8, 0, 76, ['#4a4e54', '#2a2e32']));
    if (q.model >= 1) { g.beginPath(); g.moveTo(TX, 8); g.lineTo(TX, -10); strokeP(g, '#2a2a2a', 4); }
    // ---- 外墙 ----
    var WT = 250, WB = 640;
    bricks(g, q, { xn: -20, yn0: WT, yn1: WB, xf: W + 20, yf0: WT, yf1: WB, nx: 60, ny: 28, seed: 504, wet: 0.85, col: '#743426', dk: '#4a1e14', lt: '#8a4432', mortar: '#4a3c36', vary: 0.7, light: K.lin(g, 0, WT, 0, WB, ['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.25)']) });
    coping(g, q, -20, WT, W + 20, WT, 26, { top: '#8a8680', col: '#4a4744' });
    // 塔身在墙前的部分（塔骑在墙上）
    K.poly(g, [TX - 100, WB, TX + 100, WB, TX + 100, WT - 26, TX - 100, WT - 26]);
    bricks(g, q, { xn: TX - 100, yn0: WT - 26, yn1: WB, xf: TX + 100, yf0: WT - 26, yf1: WB, nx: 8, ny: 16, seed: 505, wet: 0.85, col: '#7a3828', dk: '#4e2216', lt: '#8e4834', mortar: '#4a3c36', vary: 0.7, light: K.lin(g, TX - 100, 0, TX + 100, 0, ['rgba(255,255,255,0.04)', 'rgba(0,0,0,0.35)']) });
    if (q.light >= 1) { K.ao(g, TX - 100, WT - 26, 200, WB - WT + 26, 30, 0.35, 'lr'); }
    // ---- 地面（草与泥） ----
    var gnd = [-20, WB, W + 20, WB, W + 20, H, -20, H];
    K.poly(g, gnd); paint(g, q, K.lin(g, 0, WB, 0, H, ['#3e4a34', '#2e3a26', '#26301e']), 'noise', 0.5, 70);
    if (q.light >= 1) { rectP(g, 0, WB, W, 40); fillP(g, K.lin(g, 0, WB, 0, WB + 40, ['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)'])); }
    if (q.model >= 1) { r = RNG(506); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 160, 320); i++) { var gx = r() * W, gy = r.range(WB + 10, H), gl = r.range(6, 22) * (gy / 760); g.moveTo(gx - gl * 0.4, gy - gl * 0.8); g.lineTo(gx, gy); g.lineTo(gx + 2, gy - gl); g.moveTo(gx, gy); g.lineTo(gx + gl * 0.4, gy - gl * 0.7); } strokeP(g, 'rgba(84,110,62,0.85)', 2); }
    // 踩出来的小路与水洼
    if (q.model >= 1) { r = RNG(511); for (i = 0; i < 8; i++) K.blob(g, r.range(700, 1400), r.range(880, 1040), r.range(40, 90), '#4a4236', 0.45); } // 踩秃了的泥地
    puddle(g, q, 1060, 960, 150, 20, { far: 'rgba(150,160,170,0.6)', near: 'rgba(40,40,36,0.55)', seed: 507, rip: 'rgba(220,230,240,0.12)' });
    // ---- 一排无名的小墓碑 ----
    r = RNG(508);
    var row2 = K.byModel(q, 7, 9, 11), row1 = K.byModel(q, 5, 7, 8);
    for (i = 0; i < row2; i++) smallStone(g, q, lerp(220, 1290, i / (row2 - 1)) + r.range(-12, 12), 690 + r.range(-6, 6), r.range(40, 56), r.range(66, 100), i % 3, { tilt: r.range(-0.08, 0.08), col: mixc('#6a6862', '#5a5a50', r()) });
    for (i = 0; i < row1; i++) smallStone(g, q, lerp(200, 1300, i / (row1 - 1)) + r.range(-16, 16) + (i === 3 ? 60 : 0), 820 + r.range(-8, 8), r.range(62, 84), r.range(100, 150), (i + 1) % 3, { tilt: r.range(-0.07, 0.07), col: mixc('#727068', '#5e5c54', r()) });
    // ---- 合葬碑 ----
    var MX = 1540, MB = 840;
    K.poly(g, [MX - 170, MB, MX + 170, MB, MX + 160, MB - 40, MX - 160, MB - 40]); paint(g, q, K.lin(g, 0, MB - 40, 0, MB, ['#7a766e', '#4e4a44']), 'rock', 0.5, 50);
    K.poly(g, [MX - 130, MB - 40, MX + 130, MB - 40, MX + 122, MB - 96, MX - 122, MB - 96]); paint(g, q, K.lin(g, 0, MB - 96, 0, MB - 40, ['#8a867e', '#5a5650']), 'rock', 0.5, 50);
    K.poly(g, [MX - 92, MB - 96, MX + 92, MB - 96, MX + 86, 300, MX + 40, 268, MX - 40, 268, MX - 86, 300]);
    paint(g, q, K.lin(g, MX - 92, 0, MX + 92, 0, ['#8e8a82', '#706c66', '#46423e']), 'rock', 0.6, 50);
    if (q.model >= 1) {
      g.save(); K.poly(g, [MX - 92, MB - 96, MX + 92, MB - 96, MX + 86, 300, MX + 40, 268, MX - 40, 268, MX - 86, 300]); g.clip();
      rectP(g, MX - 92, 268, 184, MB - 364); fillP(g, K.lin(g, 0, 268, 0, MB - 96, ['rgba(220,226,232,0.12)', 'rgba(0,0,0,0)', 'rgba(20,30,16,0.45)']));
      r = RNG(509); g.beginPath(); for (i = 0; i < 12; i++) { var sx = MX + r.range(-80, 80), sy = r.range(280, 500); g.moveTo(sx, sy); g.lineTo(sx + r.range(-2, 2), sy + r.range(60, 200)); } strokeP(g, 'rgba(20,20,16,0.25)', 4);
      g.restore();
    }
    vtext(g, '合葬之碑', MX, 400, 52, 'rgba(26,24,20,0.85)', { gap: 1.18 });
    if (q.model >= 1) vtext(g, '合葬之碑', MX + 1.5, 401.5, 52, 'rgba(200,196,186,0.18)', { gap: 1.18 });
    // 线香台与花立
    rectP(g, MX - 40, MB - 60, 80, 20); fillP(g, '#3a3834');
    for (i = -1; i <= 1; i += 2) { rectP(g, MX + i * 110 - 12, MB - 120, 24, 80); fillP(g, K.lin(g, MX + i * 110 - 12, 0, MX + i * 110 + 12, 0, ['#8a867e', '#4a4640'])); }
    if (q.light >= 1) K.contact(g, MX, MB + 4, 200, 16, 0.55);
    // ---- 供花：空瓶里的白雏菊 ----
    var FX = 800, FB = 826;
    for (i = 0; i < 5; i++) daisy(g, q, FX - 22 + i * 11 + (i % 2) * 3, FB - 96 + (i % 3) * 12, 0.85, { bend: (i - 2) * 6, len: 70 });
    K.poly(g, [FX - 16, FB, FX + 16, FB, FX + 14, FB - 50, FX + 8, FB - 60, FX + 8, FB - 72, FX - 8, FB - 72, FX - 8, FB - 60, FX - 14, FB - 50]);
    fillP(g, 'rgba(170,200,190,0.45)');
    if (q.light >= 1) { g.beginPath(); g.moveTo(FX - 9, FB - 46); g.lineTo(FX - 9, FB - 6); strokeP(g, 'rgba(255,255,255,0.5)', 2.5); K.contact(g, FX, FB + 2, 30, 6, 0.5); }
    daisy(g, q, 856, 832, 0.8, { stem: false, tilt: 0.5 }); // 一朵落在地上
    rainVeil(g, q, 0, 300, W, 780, 0.035, 510, 0.4);
    finish(g, q, { vig: 0.3 });
  }
  DM.HDBG.def('graves', {
    outdoor: true,
    draw: function (g, q) { drawGraves(g, q); },
    lights: [],
    key: { x: 0.35, color: '#d0d6dc', amb: '#4e565c', rim: 0.3 }
  });

  /* =================================================================
   * 后山的墓地 grave_hill（真结局尾声，2009 年 3 月）：早春的晴天。鹃川寺后山的坡上，
   * 两座墓（槙野家、鸣泷家），各放着一朵雏菊；身后是一树早开的白梅，远处是雪还没化尽的山与不归谷。
   * ================================================================= */
  function familyGrave(g, q, x, base, s, name) {
    var st = '#8c8a86', lt = '#b6b4ae', dk = '#54524e', i;
    function slab(w, h, y) { K.poly(g, [x - w / 2, y, x + w / 2, y, x + w / 2 - 4 * s, y - h, x - w / 2 + 4 * s, y - h]); paint(g, q, K.lin(g, x - w / 2, 0, x + w / 2, 0, [lt, st, dk]), 'rock', 0.4, 40); g.beginPath(); g.moveTo(x - w / 2 + 4 * s, y - h); g.lineTo(x + w / 2 - 4 * s, y - h); strokeP(g, 'rgba(255,255,250,0.5)', 2); }
    // 外柵（低石栏）
    K.poly(g, [x - 190 * s, base, x + 190 * s, base, x + 180 * s, base - 30 * s, x - 180 * s, base - 30 * s]); paint(g, q, K.lin(g, 0, base - 30 * s, 0, base, [lt, dk]), 'rock', 0.4, 40);
    slab(260 * s, 46 * s, base - 30 * s);
    slab(190 * s, 50 * s, base - 76 * s);
    // 竿石
    var top = base - 126 * s - 330 * s;
    K.poly(g, [x - 66 * s, base - 126 * s, x + 66 * s, base - 126 * s, x + 66 * s, top + 8 * s, x + 58 * s, top, x - 58 * s, top, x - 66 * s, top + 8 * s]);
    paint(g, q, K.lin(g, x - 66 * s, 0, x + 66 * s, 0, ['#c8c6c0', '#9a9892', '#5e5c58']), 'rock', 0.35, 40);
    if (q.light >= 1) { rectP(g, x + 30 * s, top, 36 * s, 330 * s); fillP(g, 'rgba(30,40,60,0.18)'); g.beginPath(); g.moveTo(x - 64 * s, top + 8 * s); g.lineTo(x - 64 * s, base - 128 * s); strokeP(g, 'rgba(255,252,240,0.5)', 2.5); }
    vtext(g, name, x, top + 52 * s, 38 * s, 'rgba(40,38,34,0.85)', { gap: 1.15 });
    // 花立、水鉢、香炉
    for (i = -1; i <= 1; i += 2) { rectP(g, x + i * 100 * s - 12 * s, base - 120 * s, 24 * s, 44 * s); fillP(g, K.lin(g, 0, base - 120 * s, 0, base - 76 * s, [lt, dk])); }
    rectP(g, x - 36 * s, base - 96 * s, 72 * s, 20 * s); fillP(g, dk);
    // 新换的一束花（早春：油菜花与小菊）
    for (i = -1; i <= 1; i += 2) {
      var fx = x + i * 100 * s, fy = base - 124 * s;
      g.beginPath(); for (var k = 0; k < 5; k++) { g.moveTo(fx, fy); g.lineTo(fx + (k - 2) * 7 * s, fy - 40 * s - (k % 2) * 8 * s); } strokeP(g, '#5a7a3a', 2 * s);
      for (k = 0; k < 5; k++) { K.ellipse(g, fx + (k - 2) * 7 * s, fy - 42 * s - (k % 2) * 8 * s, 6 * s, 5 * s); fillP(g, k % 2 ? '#f0d040' : '#f4f0e8'); }
    }
    if (q.light >= 1) K.contact(g, x + 30 * s, base + 4, 230 * s, 20 * s, 0.4);
  }
  function plumBranch(g, q, pts, s, seed, col) {
    var r = RNG(seed), i;
    g.beginPath(); g.moveTo(pts[0], pts[1]); for (i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); strokeP(g, '#3a2a24', 16 * s);
    g.beginPath(); for (i = 2; i < pts.length; i += 2) { var bx = pts[i], by = pts[i + 1]; for (var k = 0; k < 2; k++) { var a = r.range(-PI, 0), l = r.range(60, 140) * s; g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * l, by + Math.sin(a) * l * 0.7); } } strokeP(g, '#4a3a30', 5 * s);
    var n = K.byModel(q, 20, 45, 80);
    for (i = 0; i < n; i++) {
      var j = 2 * Math.floor(r() * (pts.length / 2 - 1)), t = r(), px = lerp(pts[j], pts[j + 2], t) + r.range(-60, 60) * s, py = lerp(pts[j + 1], pts[j + 3], t) + r.range(-50, 30) * s, pr = r.range(5, 9) * s;
      for (var p = 0; p < 5; p++) { var pa = p / 5 * TAU; K.ellipse(g, px + Math.cos(pa) * pr * 0.6, py + Math.sin(pa) * pr * 0.6, pr * 0.55, pr * 0.55); fillP(g, col); }
      K.ellipse(g, px, py, pr * 0.25, pr * 0.25); fillP(g, '#e8a040');
    }
  }
  function drawGraveHill(g, q) {
    var i, r;
    skyField(g, q, { h: 700, pal: SKY_CLEAR, top: '#5a92cc', hor: '#e4eef4', gx: 0.15, gy: 0.08, gs: 0.6, cover: 0.28, seed: 601, hzk: 0.4 });
    // 远山（残雪）
    var far = mount(g, q, { base: 250, h: 120, amp: 36, seed: 602, color: '#8aa0b8', top: '#a8bccc', waves: 2.2, ph: 0.3 });
    if (q.model >= 1) { // 山顶的残雪
      g.save(); K.poly(g, far.concat([W + 20, 260, -20, 260])); g.clip();
      g.beginPath(); for (i = 0; i < far.length; i += 2) g.lineTo(far[i], far[i + 1] + 14 + Math.sin(i * 0.7) * 8); for (i = far.length - 2; i >= 0; i -= 2) g.lineTo(far[i], far[i + 1] - 4); g.closePath(); fillP(g, 'rgba(250,252,255,0.8)');
      g.restore();
    }
    haze(g, 0, 160, W, 140, '#e8f0f4', 0, 0.5);
    var m2 = mount(g, q, { base: 300, h: 80, amp: 20, seed: 603, color: '#5a7268', top: '#6e8478', waves: 1.4, ph: 1.2 });
    cedarRidge(g, q, m2, { h: 26, step: 8, rows: 2, color: '#3e5a48', seed: 604 });
    // 谷底：鹃川与远处的红砖（不归谷监狱）
    K.poly(g, [-20, 330, W + 20, 330, W + 20, 400, -20, 400]); fillP(g, K.lin(g, 0, 330, 0, 400, ['#7a8c78', '#8a9a6e']));
    g.beginPath(); g.moveTo(-20, 360); g.bezierCurveTo(400, 340, 700, 372, 1000, 356); g.bezierCurveTo(1300, 342, 1600, 366, W + 20, 352); strokeP(g, 'rgba(220,236,244,0.7)', 3);
    for (i = 0; i < 5; i++) { rectP(g, 1300 + i * 26, 334 - (i % 2) * 6, 20, 12 + (i % 2) * 6); fillP(g, '#9a5a44'); }
    rectP(g, 1260, 344, 180, 4); fillP(g, '#8a5040');
    haze(g, 0, 300, W, 100, '#e8f0f4', 0.45, 0.15);
    // ---- 近处的山坡 ----
    var hill = [-20, 396, 300, 380, 700, 404, 1100, 394, 1500, 384, W + 20, 408];
    smoothPath(g, hill.slice(0, 12), false); g.lineTo(W + 20, H); g.lineTo(-20, H); g.closePath(); paint(g, q, K.lin(g, 0, 380, 0, H, ['#9aa070', '#7a8452', '#5e6a3e']), 'noise', 0.45, 80);
    if (q.model >= 1) { r = RNG(605); for (i = 0; i < K.byModel(q, 0, 20, 36); i++) K.blob(g, r() * W, r.range(420, H), r.range(40, 120), r() < 0.5 ? '#b4a878' : '#8a9a5a', 0.35); }
    // 后面的老墓与卒塔婆（远一些，小一些）
    r = RNG(606);
    for (i = 0; i < 6; i++) { var ox = [120, 260, 1560, 1680, 1800, 380][i], ob = 430 + r.range(-10, 10); smallStone(g, q, ox, ob, r.range(26, 36), r.range(50, 76), 2, { col: '#8a8880' }); }
    g.beginPath(); for (i = 0; i < 5; i++) { var sx2 = 1600 + i * 16; g.moveTo(sx2, 430); g.lineTo(sx2 + 2, 330); } strokeP(g, '#a8987a', 7);
    // 白梅
    plumBranch(g, q, [1940, 360, 1820, 300, 1700, 250, 1600, 160, 1540, 120], 1, 607, '#fbf6f4');
    plumBranch(g, q, [-20, 200, 100, 160, 220, 140, 320, 90], 0.8, 608, '#fdeef0');
    // 石阶小路（到两座墓之间）
    K.poly(g, [900, 600, 1020, 600, 1180, H + 10, 740, H + 10]); paint(g, q, K.lin(g, 0, 600, 0, H, ['#b8ae94', '#9a8e74']), 'rock', 0.4, 60);
    if (q.model >= 1) { g.beginPath(); for (i = 0; i < 6; i++) { var yy = lerp(640, 1040, i / 5), hw = lerp(84, 210, i / 5); g.moveTo(960 - hw, yy); g.lineTo(960 + hw, yy + 4); } strokeP(g, 'rgba(90,80,60,0.45)', 3); }
    // ---- 两座墓 ----
    familyGrave(g, q, 660, 830, 1.06, '槙野家之墓');
    familyGrave(g, q, 1260, 830, 1.06, '鸣泷家之墓');
    // 各一朵雏菊（放在台阶上）
    daisy(g, q, 640, 812, 1.1, { stem: false, tilt: 0.55 }); g.beginPath(); g.moveTo(646, 816); g.quadraticCurveTo(690, 822, 724, 816); strokeP(g, '#5a7a3a', 2.6);
    daisy(g, q, 1240, 812, 1.1, { stem: false, tilt: 0.55 }); g.beginPath(); g.moveTo(1246, 816); g.quadraticCurveTo(1290, 822, 1324, 816); strokeP(g, '#5a7a3a', 2.6);
    // 前景的嫩草与小花（阿拉伯婆婆纳的蓝点）
    if (q.model >= 1) {
      r = RNG(609); g.beginPath(); for (i = 0; i < K.byModel(q, 0, 120, 240); i++) { var gx = r() * W, gy = r.range(860, H), gl = r.range(8, 22); if (gx > 760 && gx < 1180) continue; g.moveTo(gx - gl * 0.4, gy - gl * 0.8); g.lineTo(gx, gy); g.lineTo(gx + 2, gy - gl); } strokeP(g, 'rgba(110,150,60,0.9)', 2);
      for (i = 0; i < K.byModel(q, 0, 30, 60); i++) { var bx = r() * W, by = r.range(880, H); if (bx > 760 && bx < 1180) continue; K.ellipse(g, bx, by, 4, 4); fillP(g, r() < 0.7 ? '#6a8ee0' : '#f4f0e0'); }
    }
    if (q.light >= 2) { K.shaft(g, [0, 0, 500, 0, 1300, H, 400, H], '#fff4dc', 0.1, 0, 0, 900, H); r = RNG(610); K.motes(g, r, 30, 200, 100, 900, 700, '#fff8e8', 0.5); }
    finish(g, q, { vig: 0.18 });
  }
  DM.HDBG.def('grave_hill', {
    outdoor: true,
    draw: function (g, q) { drawGraveHill(g, q); },
    lights: [],
    key: { x: 0.15, color: '#fff2dc', amb: '#a8b8c8', rim: 0.6 }
  });

  /* =================================================================
   * 集会 rally（1994 年秋，公民馆礼堂）：舞台上横幅「要求早日执行」、讲台与话筒、
   * 台前两瓶白菊；台下一排排折叠椅与听众的背影；右边是举着相机的记者（闪光灯）。
   * 回忆场景，引擎会叠加棕褐色；这里用灯笼橙与靛蓝打底。
   * ================================================================= */
  function drawRally(g, q) {
    var i, r, x;
    var BX0 = 220, BX1 = 1700, BT = 40, SF = 640, SE = 720;
    // 天花板与侧墙
    K.poly(g, [0, 0, W, 0, BX1, BT, BX0, BT]); fillP(g, '#2a2a3a');
    K.poly(g, [0, 0, BX0, BT, BX0, SE, 0, 900]); paint(g, q, K.lin(g, 0, 0, BX0, 0, ['#5a5468', '#3a364a']), 'plaster', 0.4, 120);
    K.poly(g, [W, 0, BX1, BT, BX1, SE, W, 900]); paint(g, q, K.lin(g, W, 0, BX1, 0, ['#5a5468', '#3a364a']), 'plaster', 0.4, 120);
    // 侧墙的高窗（秋天的傍晚光）
    for (i = 0; i < 2; i++) {
      var t0 = 0.15 + i * 0.4, t1 = t0 + 0.25;
      var lx0 = lerp(0, BX0, t0), lx1 = lerp(0, BX0, t1), ty0 = lerp(60, BT + 60, t0), ty1 = lerp(60, BT + 60, t1), by0 = lerp(560, 460, t0), by1 = lerp(560, 460, t1);
      K.poly(g, [lx0, ty0, lx1, ty1, lx1, by1, lx0, by0]); fillP(g, K.lin(g, 0, 60, 0, 560, ['#e8c890', '#c89060']));
      K.poly(g, [W - lx0, ty0, W - lx1, ty1, W - lx1, by1, W - lx0, by0]); fillP(g, K.lin(g, 0, 60, 0, 560, ['#e8c890', '#c89060']));
      if (q.model >= 1) { g.beginPath(); var mx = (lx0 + lx1) / 2; g.moveTo(mx, (ty0 + ty1) / 2); g.lineTo(mx, (by0 + by1) / 2); g.moveTo(W - mx, (ty0 + ty1) / 2); g.lineTo(W - mx, (by0 + by1) / 2); strokeP(g, '#3a3040', 4); }
    }
    if (q.light >= 1) { K.shaft(g, [40, 120, 160, 100, 620, 900, 300, 900], '#ffd8a0', 0.08, 100, 100, 400, 900); K.shaft(g, [W - 40, 120, W - 160, 100, W - 620, 900, W - 300, 900], '#ffd8a0', 0.06, W - 100, 100, W - 400, 900); }
    // 舞台：幕布
    rectP(g, BX0, BT, BX1 - BX0, SF - BT); fillP(g, '#3a1420');
    r = RNG(701);
    for (x = BX0; x < BX1; x += 46) { rectP(g, x, BT, 46, SF - BT); fillP(g, K.lin(g, x, 0, x + 46, 0, ['rgba(0,0,0,0.45)', 'rgba(255,140,140,0.12)', 'rgba(0,0,0,0.35)'])); }
    rectP(g, BX0, BT, BX1 - BX0, 50); fillP(g, K.lin(g, 0, BT, 0, BT + 50, ['#5a1a28', '#3a0e18']));
    if (q.model >= 1) { g.beginPath(); for (x = BX0; x <= BX1; x += 46) { g.moveTo(x, BT + 50); g.quadraticCurveTo(x + 23, BT + 64, x + 46, BT + 50); } strokeP(g, '#2a0a12', 4); }
    // 舞台上方的聚光
    if (q.light >= 1) { K.shaft(g, [900, BT, 1020, BT, 1160, SF, 760, SF], '#fff0d0', 0.12, 960, BT, 960, SF); K.glow(g, 960, 520, 420, '#ffd8a0', 0.18); }
    // 横幅
    var BN0 = 320, BN1 = 1600, BNT = 84, BNB = 196;
    g.beginPath(); g.moveTo(BN0, BNT); g.quadraticCurveTo(960, BNT + 10, BN1, BNT); g.lineTo(BN1, BNB); g.quadraticCurveTo(960, BNB + 8, BN0, BNB); g.closePath();
    paint(g, q, K.lin(g, 0, BNT, 0, BNB, ['#f4f0e8', '#dcd6ca']), 'fabric', 0.35, 60);
    if (q.model >= 1) { g.beginPath(); for (i = 1; i < 6; i++) { var fx = lerp(BN0, BN1, i / 6); g.moveTo(fx, BNT + 4); g.quadraticCurveTo(fx + 10, (BNT + BNB) / 2, fx - 4, BNB - 2); } strokeP(g, 'rgba(120,100,90,0.18)', 6); }
    g.beginPath(); g.moveTo(BN0, BNT); g.lineTo(BN0 - 40, BT + 4); g.moveTo(BN1, BNT); g.lineTo(BN1 + 40, BT + 4); strokeP(g, '#1a1414', 2);
    sign(g, '要求早日执行', 960, (BNT + BNB) / 2 + 4, 84, '#141010', { weight: 'bold' });
    // 舞台地板与台口
    K.poly(g, [BX0, SF, BX1, SF, BX1 + 30, SE - 30, BX0 - 30, SE - 30]); paint(g, q, K.lin(g, 0, SF, 0, SE, ['#6a4a34', '#8a6040']), 'wood', 0.5, 80);
    rectP(g, BX0 - 30, SE - 30, BX1 - BX0 + 60, 30); fillP(g, K.lin(g, 0, SE - 30, 0, SE, ['#3a2418', '#1e120c']));
    // 讲台
    var PX = 960;
    K.poly(g, [PX - 150, SF + 40, PX + 150, SF + 40, PX + 136, 450, PX - 136, 450]); paint(g, q, K.lin(g, PX - 150, 0, PX + 150, 0, ['#8a5a34', '#6a4024', '#3a2010']), 'wood', 0.5, 60, 1, 1, PI / 2);
    K.poly(g, [PX - 160, 450, PX + 160, 450, PX + 150, 428, PX - 150, 428]); fillP(g, '#9a6a40');
    K.ellipse(g, PX, 560, 46, 46); fillP(g, '#c8a050'); K.ellipse(g, PX, 560, 36, 36); fillP(g, '#7a4a24'); // 徽章（无字）
    if (q.light >= 1) K.contact(g, PX, SF + 44, 180, 14, 0.5);
    // 话筒：鹅颈 + 话筒头
    g.beginPath(); g.moveTo(PX + 20, 430); g.quadraticCurveTo(PX + 30, 380, PX, 360); strokeP(g, '#1a1a1a', 6);
    K.rr(g, PX - 14, 330, 28, 40, 12); fillP(g, K.lin(g, PX - 14, 0, PX + 14, 0, ['#8a8a8a', '#3a3a3a', '#1a1a1a']));
    if (q.model >= 1) { g.beginPath(); for (i = 0; i < 4; i++) { g.moveTo(PX - 12, 338 + i * 7); g.lineTo(PX + 12, 338 + i * 7); } strokeP(g, 'rgba(0,0,0,0.5)', 1.5); }
    // 台前的白菊
    for (i = -1; i <= 1; i += 2) {
      var vx = PX + i * 360, vb = SE - 30;
      K.poly(g, [vx - 36, vb, vx + 36, vb, vx + 44, vb - 80, vx - 44, vb - 80]); fillP(g, K.lin(g, vx - 44, 0, vx + 44, 0, ['#5a6a7a', '#2a3440']));
      r = RNG(702 + i);
      for (var k = 0; k < K.byModel(q, 6, 10, 14); k++) { var cx = vx + r.range(-60, 60), cy = vb - 100 - r.range(0, 70); K.ellipse(g, cx, cy, 18, 15); fillP(g, '#f2ece0'); if (q.model >= 1) { K.ellipse(g, cx, cy, 8, 7); fillP(g, '#d8ceb8'); } }
      g.beginPath(); for (k = 0; k < 6; k++) { g.moveTo(vx + (k - 2.5) * 10, vb - 80); g.lineTo(vx + (k - 2.5) * 20, vb - 140); } strokeP(g, '#3a5a2a', 3);
    }
    // 地面
    K.poly(g, [0, 900, BX0, SE, BX1, SE, W, 900, W, H, 0, H]); paint(g, q, K.lin(g, 0, SE, 0, H, ['#4a3e3a', '#2a2224']), 'wood', 0.35, 120);
    // 右：记者（相机、闪光灯）
    function reporter(px, pb, sc, flash) {
      g.beginPath(); g.arc(px, pb - 170 * sc, 20 * sc, 0, TAU);
      g.moveTo(px - 36 * sc, pb - 140 * sc); g.lineTo(px + 36 * sc, pb - 140 * sc); g.lineTo(px + 30 * sc, pb); g.lineTo(px - 30 * sc, pb); g.closePath(); fillP(g, '#121018');
      g.beginPath(); g.moveTo(px - 30 * sc, pb - 130 * sc); g.lineTo(px - 50 * sc, pb - 170 * sc); g.moveTo(px + 30 * sc, pb - 130 * sc); g.lineTo(px + 10 * sc, pb - 172 * sc); strokeP(g, '#121018', 16 * sc);
      K.rr(g, px - 50 * sc, pb - 196 * sc, 64 * sc, 40 * sc, 6 * sc); fillP(g, '#1a1a20'); K.ellipse(g, px - 52 * sc, pb - 176 * sc, 14 * sc, 14 * sc); fillP(g, '#2a2a30');
      if (flash) { rectP(g, px - 40 * sc, pb - 222 * sc, 30 * sc, 22 * sc); fillP(g, '#fffcf0'); if (q.light >= 1) { K.glow(g, px - 25 * sc, pb - 210 * sc, 260 * sc, '#ffffff', 0.55); K.glow(g, px - 25 * sc, pb - 210 * sc, 60 * sc, '#ffffff', 0.9); } }
    }
    reporter(1600, 740, 1.05, false); reporter(1760, 730, 1.0, true); reporter(1680, 760, 1.15, false);
    // 电视摄像机三脚架
    g.beginPath(); g.moveTo(1540, 730); g.lineTo(1500, 800); g.moveTo(1540, 730); g.lineTo(1560, 806); g.moveTo(1540, 730); g.lineTo(1590, 790); strokeP(g, '#18161c', 5);
    K.rr(g, 1480, 650, 110, 70, 8); fillP(g, '#22202a'); rectP(g, 1440, 672, 40, 30); fillP(g, '#2e2c36');
    // 前景：一排排折叠椅与听众的背影
    r = RNG(703);
    var rows = [[810, 0.62, 14], [900, 0.8, 11], [1010, 1.0, 9]];
    for (var j = 0; j < rows.length; j++) {
      var yb = rows[j][0], sc = rows[j][1], n = rows[j][2];
      for (i = 0; i < n; i++) {
        var cxx = lerp(100, 1820, (i + 0.5) / n) + (j % 2) * 30 * sc;
        if (j === 0 && cxx > 1440) continue;
        var seated = r() < 0.7;
        if (seated) { // 人：头与肩
          var hc = r() < 0.5 ? '#141018' : '#1e1820';
          g.beginPath(); g.moveTo(cxx - 46 * sc, yb - 70 * sc); g.quadraticCurveTo(cxx - 44 * sc, yb - 120 * sc, cxx, yb - 124 * sc); g.quadraticCurveTo(cxx + 44 * sc, yb - 120 * sc, cxx + 46 * sc, yb - 70 * sc); g.closePath(); fillP(g, hc);
          K.ellipse(g, cxx, yb - 150 * sc, 24 * sc, 28 * sc); fillP(g, hc);
        }
        // 椅背
        K.rr(g, cxx - 48 * sc, yb - 90 * sc, 96 * sc, 54 * sc, 6 * sc); fillP(g, K.lin(g, 0, yb - 90 * sc, 0, yb - 36 * sc, ['#7a7a84', '#4a4a54']));
        g.beginPath(); g.moveTo(cxx - 42 * sc, yb - 36 * sc); g.lineTo(cxx - 44 * sc, yb + 40 * sc); g.moveTo(cxx + 42 * sc, yb - 36 * sc); g.lineTo(cxx + 44 * sc, yb + 40 * sc); strokeP(g, '#3a3a44', 5 * sc);
        if (q.light >= 1) { g.beginPath(); g.moveTo(cxx - 44 * sc, yb - 88 * sc); g.lineTo(cxx + 44 * sc, yb - 88 * sc); strokeP(g, 'rgba(255,220,180,0.35)', 2 * sc); }
      }
    }
    finish(g, q, { vig: 0.45 });
  }
  DM.HDBG.def('rally', {
    outdoor: false,
    draw: function (g, q) { drawRally(g, q); },
    lights: [
      { x: 960, y: 460, r: 420, color: '#ffd8a0', i: 0.3, flicker: 0.02, kind: 'lamp' },
      { x: 1735, y: 520, r: 260, color: '#ffffff', i: 0.45, flicker: 0.5, kind: 'flash' }],
    key: { x: 0.5, color: '#ffd8a0', amb: '#3a3448', rim: 0.4 }
  });

  // black / white：provider 自己处理，这里只留一个兜底
  DM.HDBG.def('black', { outdoor: false, draw: function (g) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }, lights: [] });
  DM.HDBG.def('white', { outdoor: false, draw: function (g) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }, lights: [] });

})(typeof window !== 'undefined' ? window : globalThis);
