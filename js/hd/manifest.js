/* HD 美术脚本清单（按顺序注入；缺失的文件会被跳过） */
(function (root) {
  var DM = root.DM = root.DM || {};
  DM.HD_FILES = [
    'js/hd/kit.js',
    'js/hd/provider.js',
    'js/hd/chars.js',          // 角色生成器（沿用前作，第四部扩展了面具/法衣等部件）
    'js/hd/cast.js',           // 本作角色配置
    'js/hd/bg_outdoor.js',     // 户外与回忆：标题、地图、隧道、正门前庭、中庭、后巷、不归桥、鹃川寺、锯木厂、无缘墓、集会、后山墓地
    'js/hd/bg_prison.js',      // 监狱室内：中央看守所（审判）、看守台、前台、食堂、厨房、所长室、放送室、资料室、面会室、舍房走廊、客房、独居房、木工场、浴场、锅炉房
    'js/hd/bg_gallows.js',     // 刑场与暗处：教诲室、执行室、按钮室、立会室、刑场地下室、教诲堂、惩罚房走廊、惩罚房
    'js/hd/icons.js',          // 证据图标（前作）
    'js/hd/icons3.js',         // 证据图标（第三部）
    'js/hd/icons4.js'          // 证据图标（第四部新增）
  ];
  DM.PX_FILES = [];            // 没有像素版美术；老设备请用「低」画质预设
})(typeof window !== 'undefined' ? window : globalThis);
