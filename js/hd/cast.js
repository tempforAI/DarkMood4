/* DARK MOOD Ⅳ《不归谷审判》角色 HD 配置（格式见 js/hd/chars.js 顶部注释与“第四部扩展”说明）
 * 2008 年 9 月，台风中的不归谷：夏末秋初，雨衣、薄外套、长袖衬衫；回忆角色（1994）是盛夏夜祭的浴衣。
 *
 * 变体（同一角色在不同时间点的外观，证据相关）：
 *   立绘 id 写成 'id@变体名'，或用下面 HC.alias 里的别名 id。例：
 *     kashiwagi@patch        第四章 15:00 之后：右眼戴黑色眼罩
 *     kashiwagi@nolink       案发后：左手袖口的向日葵银袖扣不见了
 *     kashiwagi@patch_nolink 两者同时
 *     enjo@sleeve            右袖卷起，露出前臂上三道旧抓痕
 *     enjo@blood             第四章：左袖口有血迹
 *     enjo@bandage           1994 年的照片：右前臂缠着绷带
 *     enjo@1994              1994 年目击证词：白衣、卷起袖子、手臂上有红色伤痕
 *     young_akari@festival   1994 夏祭：拿团扇（不拿话筒）
 *     young_akari@rally      1994 集会：白衬衫 + 话筒
 */
(function (root) {
  'use strict';
  var DM = root.DM = root.DM || {};
  var HC = DM.HDChar;
  if (!HC || !HC.def) return;
  var D = function (id, o) { HC.def(id, o); };

  D('ritsu', {
    sex: 'm', age: 30, height: 176, skin: '#f1d2b8', face: 'sharp',
    hair: { style: 'short_messy', color: '#2a2f3a', extras: [{ k: 'ahoge' }, { k: 'strand', side: -1 }] },
    eyes: { shape: 'sharp', color: '#3a5a8a' }, brows: { shape: 'sharp' },
    outfit: { k: 'trench', c: '#33363d', c2: '#d8dde6' },
    pose: { think: 'chin' },
    expr: { smile: { mouth: 'smirk', eye: { open: 0.9, lowUp: 0.08 } } }
  });
  D('sayo', {
    sex: 'f', age: 28, height: 160, skin: '#f6dcc8', blush: 0.2,
    hair: { style: 'shoulder_straight', color: '#15151c' },
    eyes: { shape: 'round', color: '#7a3040' }, brows: { shape: 'thin' },
    outfit: { k: 'parka', c: '#2a3550', fur: false },
    acc: [{ k: 'scarf', c: '#c0282c' }, { k: 'glove_right', c: '#fbfbfd' }],
    hold: { k: 'choco', side: -1, glove: '#fbfbfd' },
    expr: { smile: { eye: { mode: 'happy' }, mouth: 'smile', blush: 0.4 } }
  });
  // 雏 = 灯：同一张脸。雏的厚刘海遮住左眉的旧疤；灯把刘海拨开，疤露出来
  D('hina', {
    sex: 'f', age: 28, height: 158, skin: '#f4e0d0',
    hair: { style: 'long_straight', color: '#1a1a1e', bangs: { k: 'blunt', len: 0.78 } },
    eyes: { shape: 'big_calm', color: '#3a3a30' }, brows: { shape: 'thin' },
    marks: [{ k: 'scar_brow', side: 1 }],
    outfit: { k: 'cardigan', c: '#8a8a82', c2: '#e8e4da' },
    acc: [{ k: 'daisy', side: 1 }],
    hold: { k: 'folder', side: 1, c: '#5a6a5a' }
  });
  D('akari', {
    base: 'hina', age: 26,
    hair: { bangs: { k: 'swept', len: 0.62, part: 0.6 } },
    acc: [{ k: 'daisy', side: -1, x: 0.7 }, { k: 'brow_scar', side: 1 }],
    hold: null
  });
  D('cuckoo', {
    sex: 'f', age: 26, height: 160, skin: '#1a1816', hood: { c: '#16151a' }, hair: { style: 'none' },
    mask: 'cuckoo', glow: { c: '#ff3a24' },
    outfit: { k: 'robe', c: '#16151a', c2: '#2a0c10', clasp: '#8a8a86' },
    acc: [{ k: 'barred_bib', c: '#8e8c86' }],
    hold: { k: 'verdict', side: 1, glove: '#141216' }
  });
  D('kurosu', {
    sex: 'm', age: 58, height: 172, skin: '#e8c4a0', build: 0.8, face: 'round',
    hair: { style: 'grey_slick', color: '#3a3632', grey: 0.4 },
    eyes: { shape: 'narrow', color: '#3a2a1a', bags: 1 }, brows: { shape: 'thick' },
    marks: ['jowls'],
    outfit: { k: 'suit_vest', c: '#5a3a24', c2: '#e8dcc0', c3: '#7a2a1a' },
    acc: [{ k: 'tie_pin', y: 0.4 }],
    hold: { k: 'cane_silver', side: 1, drape: '#e8c030' },
    expr: { smile: { eye: { mode: 'happy' }, mouth: 'smile_closed' } }
  });
  D('kuzumi', {
    sex: 'm', age: 52, height: 174, skin: '#e0c4a8', face: 'square', yOff: -6,
    hair: { style: 'buzz', color: '#7a7a7a' },
    eyes: { shape: 'stern', color: '#2a2a2a', bags: 1 }, brows: { shape: 'straight' },
    outfit: { k: 'manager', c: '#1e2638', c2: '#e8e8e8', c3: '#1a1e2a' },
    acc: [{ k: 'gloves', c: '#fbfbfd' }, { k: 'nameplate', x: -0.5, y: 0.4 }],
    hold: { k: 'keys', side: 1, glove: '#fbfbfd' }
  });
  D('hachiya', {
    sex: 'm', age: 47, height: 168, skin: '#d4a880', build: 0.4,
    hair: { style: 'buzz', color: '#2a2420' },
    eyes: { shape: 'small', color: '#2a1a10' }, brows: { shape: 'bushy' },
    marks: ['stubble'],
    outfit: { k: 'jumpsuit', c: '#6a6448', c2: '#4a4434' },
    acc: [{ k: 'bald_spot', x: 0.25 }, 'towel'],
    hold: { k: 'wrench', side: 1 },
    sprite: { shoe: '#1e1e20' }
  });
  D('onizuka', {
    sex: 'm', age: 63, height: 170, skin: '#d8b090', face: 'square',
    hair: { style: 'cropped', color: '#d8d4cc', hl: 0.24 },
    eyes: { shape: 'stern', color: '#2a1a10', bags: 1 }, brows: { shape: 'bushy', color: '#b8b4ac' },
    marks: ['frown_lines'],
    outfit: { k: 'jacket', c: '#5a5650', c2: '#c8c0a8' },
    acc: [{ k: 'cig_ear', side: 1 }],
    hold: { k: 'notebook', c: '#1a1614', side: -1 }
  });
  D('arisaka', {
    sex: 'm', age: 29, height: 172, skin: '#f0d4bc',
    hair: { style: 'neat_short', color: '#2a2a2e' },
    eyes: { shape: 'gentle', color: '#3a3a3a' }, brows: { shape: 'soft' },
    acc: [{ k: 'glasses', shape: 'rect', c: '#6a6a70', glare: ['dark', 'think'] }, { k: 'pen_pocket', x: 0.5, y: 0.44, second: 1 }, { k: 'bag_strap', side: -1, c: '#8a7a5a' }],
    outfit: { k: 'cardigan', c: '#c8b898', c2: '#e8ecf0', tie: 'tie', c3: '#3a4a6a' }
  });
  D('jonouchi', {
    sex: 'f', age: 57, height: 164, skin: '#f0d8c8',
    hair: { style: 'bob', color: '#b8b4b8', bangs: { k: 'swept', len: 0.72, part: 0.6, n: [3, 4, 5] }, side: { k: 'lock', len: 0.95, w: 0.17 } },
    eyes: { shape: 'cold', color: '#2a2028' }, brows: { shape: 'thin' },
    marks: [{ k: 'lipstick', c: '#9a2030' }],
    outfit: { k: 'suit', c: '#1a1a20', c2: '#f0f0f0', tie: 'none' },
    acc: ['lawyer_badge', 'pearl']
  });
  D('ema', {
    sex: 'f', age: 51, height: 162, skin: '#f2dccc',
    hair: { style: 'bun', color: '#4a4448', grey: 0.35 },
    eyes: { shape: 'tired', color: '#3a3438' }, brows: { shape: 'thin' },
    acc: [{ k: 'glasses', shape: 'oval', c: '#8a6a4a', chain: '#c8a860' }],
    outfit: { k: 'labcoat', c: '#ecece6', c2: '#3a3a44' },
    hold: { k: 'slide', side: 1 }
  });
  D('kira', {
    sex: 'f', age: 42, height: 163, skin: '#f0d0b0',
    hair: { style: 'ponytail', color: '#6a4428', wave: 1 },
    eyes: { shape: 'big', color: '#4a2a18' }, brows: { shape: 'normal' },
    outfit: { k: 'photo_vest', c: '#8a7a50', c2: '#d84a4a' },
    acc: [{ k: 'slr', mode: 'neck' }, { k: 'armband', side: 1, c: '#c8302c' }],
    hold: { k: 'scrapbook', side: -1 }
  });
  D('mido', {
    sex: 'm', age: 72, height: 168, skin: '#e8ccb4', face: 'old',
    hair: { style: 'grey_slick', color: '#e8e6e0' },
    eyes: { shape: 'stern', color: '#2a2a2a', bags: 1 }, brows: { shape: 'bushy', color: '#d8d4cc' },
    marks: ['liver_spots'],
    outfit: { k: 'haori', c: '#2a2a30', c2: '#c8c4b8' },
    acc: [{ k: 'wheelchair' }],
    hold: { k: 'notebook', c: '#3a3a30', side: 1 },
    sprite: { legs: 'robe' }
  });
  D('kashiwagi', {
    sex: 'm', age: 61, height: 170, skin: '#e8c0a0',
    hair: { style: 'comb_over', color: '#7a7470' },
    eyes: { shape: 'tired', color: '#3a3028', bags: 1 }, brows: { shape: 'soft' },
    marks: ['stubble', { k: 'red_nose' }],
    outfit: { k: 'suit_loose', c: '#6a5a44', c2: '#d8d0b8', c3: '#6a3a2a' },
    acc: ['comb_strands', 'lawyer_badge'],
    hold: { k: 'flask_link', side: 1 },
    variants: {
      patch: { acc: ['comb_strands', 'lawyer_badge', { k: 'eyepatch_med', side: -1 }] },
      nolink: { hold: { k: 'flask_link', side: 1, nolink: true } },
      patch_nolink: { acc: ['comb_strands', 'lawyer_badge', { k: 'eyepatch_med', side: -1 }], hold: { k: 'flask_link', side: 1, nolink: true } }
    }
  });
  D('enjo', {
    sex: 'm', age: 44, height: 175, skin: '#ecd0b8',
    hair: { style: 'shaved', color: '#a8a0a4' },
    eyes: { shape: 'gentle', color: '#3a2a2a' }, brows: { shape: 'soft' },
    outfit: { k: 'samue', c: '#22222a', c2: '#f0ece4' },
    acc: ['scalp', { k: 'rakusu', c: '#6a4a30' }],
    hold: { k: 'juzu', side: -1 },
    variants: {
      sleeve: { hold: { k: 'juzu', side: -1, roll: 0.28 } },
      blood: { hold: { k: 'juzu', side: -1, left: 1, blood: 1 } },
      bandage: { age: 30, hold: { k: 'juzu', side: -1, roll: 0.28, bandage: 1 } },
      '1994': { age: 30, outfit: { c: '#e8e6de', eri: '#dcd8cc', c2: '#f6f4ee' }, acc: ['scalp'], hold: { k: 'juzu', side: -1, roll: 0.28, fresh: 1, sleeveC: '#e8e6de' } }
    }
  });
  D('narutaki', {
    sex: 'm', age: 29, height: 171, skin: '#e0c0a0', build: -0.4,
    hair: { style: 'cropped', color: '#1e1e1e' },
    eyes: { shape: 'kind', color: '#2a2a2a', bags: 1 }, brows: { shape: 'straight' },
    outfit: { k: 'prison', c: '#a8aaa4', c2: '#e4e4de' },
    acc: [{ k: 'shavings', side: 1 }],
    hold: { k: 'carving', side: -1 },
    sprite: { legC: '#9a9c96' }
  });
  D('chinatsu', {
    sex: 'f', age: 17, height: 158, skin: '#f6e0cc', blush: 0.2,
    hair: { style: 'updo', color: '#141418' },
    eyes: { shape: 'round', color: '#3a2a20' }, brows: { shape: 'soft' },
    outfit: { k: 'yukata', c: '#1e2a5a', c2: '#e8e8f0', c3: '#e8c030', pat: 'iris', mc: '#f4f4f8' },
    acc: [{ k: 'kanzashi', side: 1 }],
    hold: { k: 'uchiwa', side: 1, c: '#f4f2ea', c2: '#2a3a7a', rim: '#2a3a6a' }
  });
  D('young_akari', {
    sex: 'f', age: 12, height: 142, skin: '#f6e0cc', blush: 0.3, face: 'child',
    hair: { style: 'bob', color: '#141418' },
    eyes: { shape: 'big', color: '#3a2a20' }, brows: { shape: 'soft' },
    outfit: { k: 'yukata', c: '#c83a3a', c2: '#f0e8e0', c3: '#f0d040', pat: 'goldfish', mc: '#fbf6f0', kid: 1 },
    acc: [{ k: 'plaster', side: 1 }],
    hold: { k: 'mic' },
    variants: {
      festival: { hold: { k: 'uchiwa', side: 1, c: '#fbf8f0', c2: '#e04030', pat: 'goldfish', rim: '#a02a28', size: 0.15 } },
      rally: { outfit: { k: 'blouse', c: '#f6f4f0', c3: '#c8303a' }, hold: { k: 'mic', bare: 1 } }
    }
  });
  D('officer', {
    sex: 'm', age: 40, height: 175, skin: '#e0c0a0', face: 'square',
    hair: { style: 'cap', color: '#2a2a2a' },
    eyes: { shape: 'stern', color: '#2a2a2a' }, brows: { shape: 'straight', t: 1.2 },
    outfit: { k: 'raincoat', c: '#1e2a40', c2: '#3a4a5a', reflect: true },
    acc: [{ k: 'police_cap', c: '#1e2a40' }, { k: 'walkie', side: -1, shoulder: 1 }]
  });

  // 别名：脚本里只能写纯 id 时用（立绘缓存键各自独立）
  HC.alias = HC.alias || {};
  var AL = {
    kashiwagi_patch: 'kashiwagi@patch', kashiwagi_nolink: 'kashiwagi@nolink', kashiwagi_patch_nolink: 'kashiwagi@patch_nolink',
    enjo_sleeve: 'enjo@sleeve', enjo_blood: 'enjo@blood', enjo_bandage: 'enjo@bandage', enjo_1994: 'enjo@1994',
    young_akari_festival: 'young_akari@festival', young_akari_rally: 'young_akari@rally'
  };
  for (var k in AL) if (AL.hasOwnProperty(k)) HC.alias[k] = AL[k];
})(typeof window !== 'undefined' ? window : globalThis);
