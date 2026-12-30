// Crosshair Studio profile conversion and pixel-aligned drawing.
const STORAGE_KEY = 'df-crosshair';

export const VAL_COLORS = {
  0: '#ffffff', // White
  1: '#00ff00', // Green
  2: '#7fff00', // Yellow Green
  3: '#dfff00', // Green Yellow
  4: '#ffff00', // Yellow
  5: '#00ffff', // Cyan
  6: '#ff00ff', // Pink
  7: '#ff2a3c'  // Red
};

const fine = {color:'#00ffcc', length:3.5, thickness:0.5, outline:false, offset:0};
export const CROSSHAIR_PRESETS = [
  {id:'thin', name:'细十字', cfg:fine},
  {id:'hollow', name:'空心十字', cfg:{...fine, offset:0.5}},
  {id:'compact', name:'紧凑白十字', cfg:{color:'#ffffff', length:2, thickness:2, offset:0, outline:true}},
  {id:'marteen', name:'M8 青十字', cfg:{color:'#00ffff', length:3, thickness:2, offset:0, outline:true}},
  {id:'dot', name:'小红点', cfg:{color:'#ff2a3c', length:0, dot:true, dotSize:3}},
  {id:'csgreen', name:'经典绿中空', cfg:{color:'#00ff66', length:4, thickness:2, offset:2}},
  {id:'ring', name:'空心圆', cfg:{length:0, circle:true, outline:false}},
  {id:'duo', name:'双层十字', cfg:{...fine, thickness:1, length:2, offset:1, outer:true}}
];

export const DEFAULT_CROSSHAIR = {
  color:'#ffffff', length:2, thickness:2, offset:0, opacity:1,
  outline:true, outlineWidth:1, outlineOpacity:1,
  dot:false, dotSize:2, dotOpacity:1,
  circle:false, radius:4, circleWidth:1, circleOpacity:1,
  outer:false, outerLength:3, outerThickness:1, outerOffset:6, outerOpacity:0.6
};

// Keep slider limits, saved profiles and imports on the same grid.
const controls = {
  length:['Len','臂长',0,32], thickness:['Thick','粗细',0.5,10], offset:['Off','中空间距',0,24],
  opacity:['Opacity','不透明度',0,1,0.01],
  outlineWidth:['OutlineWidth','描边宽度',0.5,4], outlineOpacity:['OutlineOpacity','不透明度',0,1,0.01],
  dotSize:['DotSize','点径',0.5,12], dotOpacity:['DotOpacity','不透明度',0,1,0.01],
  radius:['Radius','半径',0.5,32], circleWidth:['CircleWidth','环宽',0.5,8], circleOpacity:['CircleOpacity','不透明度',0,1,0.01],
  outerLength:['OuterLen','外臂长',0.5,32], outerThickness:['OuterThick','粗细',0.5,10],
  outerOffset:['OuterOff','中空间距',0,32], outerOpacity:['OuterOpacity','不透明度',0,1,0.01]
};
const layers = {
  outline:['Outline','黑色描边','outlineWidth','outlineOpacity'],
  dot:['Dot','中心点','dotSize','dotOpacity'],
  circle:['Circle','圆环','radius','circleWidth','circleOpacity'],
  outer:['Outer','外线','outerLength','outerThickness','outerOffset','outerOpacity']
};
const validColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const visible = c => (c.length && c.opacity) || (c.dot && c.dotOpacity) ||
  (c.outer && c.outerOpacity) || (c.circle && c.circleOpacity);

export function normalizeCrosshair(raw = {}) {
  const c = {...DEFAULT_CROSSHAIR};
  if (validColor(raw.color)) c.color = raw.color.toLowerCase();
  for (const key of Object.keys(layers)) c[key] = !!(raw[key] ?? c[key]);
  for (const [key,[,,min,max,step=0.5]] of Object.entries(controls)) {
    const value = Number(raw[key] ?? c[key]);
    if (Number.isFinite(value)) c[key] = Math.round(Math.max(min, Math.min(max, value)) / step) / (1 / step);
  }
  // Old profiles had one shared opacity.
  if (raw.dotOpacity == null) c.dotOpacity = c.opacity;
  if (raw.outlineOpacity == null) c.outlineOpacity = Math.min(1, c.opacity + 0.15);
  return c;
}

export function loadCrosshair() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) {
      const cfg = normalizeCrosshair(saved);
      if (visible(cfg)) return cfg;
    }
  } catch {}
  return {...DEFAULT_CROSSHAIR};
}

export function saveCrosshair(cfg) {
  const clean = normalizeCrosshair(cfg);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch {}
  return clean;
}

// Parse standard VALORANT crosshair profile code (e.g. 0;s;1;P;c;5;o;1;0l;3;0o;0;0a;1;0f;0;1b;0).
export function parseValorantCode(code) {
  const text = String(code || '').trim();
  if (!text || !text.includes(';')) return null;
  const parts = text.split(';').map(part => part.trim());
  // Focus on Primary profile section 'P' if present, otherwise parse all tokens.
  let start = parts.indexOf('P');
  if (start < 0) start = parts[0] === '0' ? 1 : 0; else start += 1;
  const map = Object.create(null);
  for (let i = start; i < parts.length; i += 2) {
    const k = parts[i], value = parts[i + 1];
    if (k === 'A' || k === 'S') break; // Stop at ADS / Sniper section.
    if (!k || !value) return null;
    map[k] = value;
  }
  const profileNumbers = ['c','h','t','o','d','z','a','0b','0l','0t','0o','0a','1b','1l','1t','1o','1a'];
  const numericFields = profileNumbers.filter(key => key in map);
  if (!numericFields.length && !('u' in map)) return null;
  for (const key of numericFields) {
    const value = Number(map[key]);
    if (!Number.isFinite(value)) return null;
    map[key] = value;
  }
  if ('u' in map && !/^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(map.u)) return null;
  if ('c' in map && !(map.c in VAL_COLORS) && !(map.c === 8 && map.u)) return null;

  const cfg = normalizeCrosshair({
    color: map.u ? '#' + map.u.slice(0, 6) : VAL_COLORS[map.c],
    length: map['0b'] === 0 ? 0 : (map['0l'] ?? 4),
    thickness: map['0t'],
    offset: map['0o'] ?? 2,
    outline: map.h === undefined ? (map.o ?? 1) > 0 : map.h !== 0,
    dot: !!map.d,
    dotSize: map.z,
    opacity: map['0a'],
    dotOpacity: map.a,
    outlineWidth: map.t,
    outlineOpacity: map.o,
    outer: map['1b'] !== 0 && (map['1l'] ?? 1) > 0 && ['1b','1l','1t','1o','1a'].some(k => k in map),
    outerLength: map['1l'],
    outerThickness: map['1t'],
    outerOffset: map['1o'],
    outerOpacity: map['1a']
  });
  return visible(cfg) ? cfg : null;
}

export function exportValorantCode(cfg) {
  const c = normalizeCrosshair(cfg);
  const entry = Object.entries(VAL_COLORS).find(([,hex]) => hex === c.color);
  const tokens = ['0','P'];
  if (entry) tokens.push('c', entry[0]);
  else tokens.push('c',8,'u',c.color.slice(1).toUpperCase() + 'FF');
  tokens.push('h',+c.outline);
  if (c.outline) tokens.push('t',c.outlineWidth,'o',c.outlineOpacity);
  if (c.dot) tokens.push('d',1,'z',c.dotSize,'a',c.dotOpacity);
  if (c.length) tokens.push('0t',c.thickness,'0l',c.length,'0o',c.offset,'0a',c.opacity,'0f',0);
  else tokens.push('0b',0);
  if (c.outer) tokens.push('1b',1,'1t',c.outerThickness,'1l',c.outerLength,'1o',c.outerOffset,'1a',c.outerOpacity,'1f',0);
  else tokens.push('1b',0);
  return tokens.join(';');
}

// Fractional dimensions and circles cannot be represented by the legacy format.
function shareCode(c) {
  const custom = c.circle || Object.entries(controls).some(([key,[,,,,step]]) => !step && !Number.isInteger(c[key]));
  if (!custom) return exportValorantCode(c);
  return 'DF1:' + JSON.stringify(c);
}

function parseCode(text) {
  if (!text.startsWith('DF1:')) return parseValorantCode(text);
  try {
    const raw = JSON.parse(text.slice(4));
    if (!validColor(raw.color) || Object.keys(DEFAULT_CROSSHAIR).some(k => typeof raw[k] !== typeof DEFAULT_CROSSHAIR[k])) return null;
    const c = normalizeCrosshair(raw);
    return visible(c) ? c : null;
  } catch { return null; }
}

// Choose a pixel center or pixel boundary to keep whole-pixel strokes crisp.
// Keep the geometry fractional so 0.5px uses partial coverage at 1× and a full pixel at 2×.
function buildCrosshairSprite(c, dpr) {
  const lines = [];
  if (c.length && c.opacity) lines.push([c.length, c.thickness, c.offset, c.opacity]);
  if (c.outer && c.outerOpacity) lines.push([c.outerLength, c.outerThickness, c.outerOffset, c.outerOpacity]);
  const pad = c.outline ? c.outlineWidth : 0;
  const extent = Math.max(1, ...lines.map(([len,t,gap]) => len + t/2 + gap),
    c.dot ? c.dotSize/2 : 0, c.circle ? c.radius + c.circleWidth/2 : 0) + pad;
  const stroke = lines[0]?.[1] ?? (c.dot ? c.dotSize : 0);
  const size = Math.ceil(extent * dpr) * 2 + Math.round(stroke * dpr) % 2;
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = size;
  const ctx = sprite.getContext('2d');
  ctx.translate(size/2, size/2);
  ctx.scale(dpr, dpr);

  function paint(expand) {
    ctx.fillStyle = expand ? '#000' : c.color;
    for (const [len,t,gap,alpha] of lines) {
      ctx.globalAlpha = expand ? c.outlineOpacity : alpha;
      const half = t/2 + expand, end = t/2 + gap + len + expand;
      const start = gap ? t/2 + gap - expand : -end;
      ctx.beginPath();
      ctx.rect(-half, start, half*2, end-start);
      ctx.rect(start, -half, end-start, half*2);
      if (gap) {
        ctx.rect(-half, -end, half*2, end-start);
        ctx.rect(-end, -half, end-start, half*2);
      }
      ctx.fill();
    }
    if (c.circle && c.circleOpacity) {
      ctx.globalAlpha = expand ? c.outlineOpacity : c.circleOpacity;
      const half = c.circleWidth/2 + expand;
      ctx.beginPath();
      ctx.arc(0,0,c.radius + half,0,2*Math.PI);
      if (c.radius > half) {
        ctx.moveTo(c.radius - half, 0);
        ctx.arc(0,0,c.radius - half,0,2*Math.PI);
      }
      ctx.fill('evenodd');
    }
    if (c.dot && c.dotOpacity) {
      ctx.globalAlpha = expand ? c.outlineOpacity : c.dotOpacity;
      const half = c.dotSize/2 + expand;
      ctx.fillRect(-half,-half,half*2,half*2);
    }
  }
  if (pad) paint(pad);
  paint(0);
  return sprite;
}

export function drawViewportCrosshair(canvas, cfg, size) {
  const dpr = devicePixelRatio || 1;
  const scaledWidth = Math.round(innerWidth * dpr);
  const scaledHeight = Math.round(innerHeight * dpr);
  // A device-pixel box can still describe the previous size during a resize.
  const width = Math.abs(size?.inlineSize - scaledWidth) <= 1 ? size.inlineSize : scaledWidth;
  const height = Math.abs(size?.blockSize - scaledHeight) <= 1 ? size.blockSize : scaledHeight;
  if (!width || !height) return;

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const sprite = buildCrosshairSprite(cfg, dpr);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(sprite, Math.floor((width - sprite.width) / 2), Math.floor((height - sprite.height) / 2));
}

function slider(key) {
  const [id,label,min,max,step=0.5] = controls[key];
  return `<div class="xhControl"><label for="xh${id}">${label}</label>
    <input type="range" id="xh${id}" min="${min}" max="${max}" step="${step}" data-key="${key}">
    <button type="button" data-step="-1" aria-label="减小${label}">−</button>
    <output for="xh${id}"></output>
    <button type="button" data-step="1" aria-label="增大${label}">+</button></div>`;
}

export function studioMarkup() {
  const swatches = ['#ffffff','#00ffcc','#00ffff','#00ff66','#ffff00','#ff2a3c','#ff4fe3'].map(hex =>
    `<button type="button" class="swatch" data-color="${hex}" style="background:${hex}" aria-label="${hex}"></button>`
  ).join('');
  const presets = CROSSHAIR_PRESETS.map(p =>
    `<button type="button" data-preset="${p.id}"><canvas aria-hidden="true"></canvas>${p.name}</button>`
  ).join('');
  const extras = Object.entries(layers).map(([key,[id,label,...fields]]) =>
    `<section class="xhLayer"><button type="button" id="xh${id}" data-layer="${key}">${label}<i></i></button>
      <div hidden>${fields.map(slider).join('')}</div></section>`
  ).join('');
  return `<div class="xhStudio">
    <div class="xhLeft">
      <div class="xhScene" data-scene="dark">
        <div class="xhView"><span>实战 1×</span><canvas class="xhSample"></canvas></div>
        <div class="xhView"><span>放大 6×</span><canvas class="xhSample"></canvas></div>
      </div>
      <div class="xhScenes">
        <button type="button" data-bg="dark" aria-pressed="true">暗部货柜</button>
        <button type="button" data-bg="light" aria-pressed="false">明亮天空</button>
        <button type="button" data-bg="wood" aria-pressed="false">木箱</button>
      </div>
      <div class="xhLabel"><label for="xhCode">导入工坊或无畏契约代码</label><small id="xhFormat"></small></div>
      <div class="xhCodeRow">
        <input type="text" id="xhCode" placeholder="粘贴工坊或无畏契约代码" spellcheck="false" maxlength="2048">
        <button type="button" id="xhImport">导入</button><button type="button" id="xhCopy">复制</button>
      </div>
      <div role="status" id="xhStatus"></div>
      <div class="xhLabel">快速预设</div>
      <div class="xhPresets">${presets}</div>
    </div>
    <div class="xhRight">
      <div class="xhLabel">准星颜色<small id="xhHex"></small></div>
      <div class="swatches">${swatches}<input type="color" id="xhColor" aria-label="自定义颜色" title="自定义颜色"></div>
      <div class="xhLabel">十字内线<small>尺寸步进 0.5 px</small></div>
      ${['length','thickness','offset','opacity'].map(slider).join('')}
      <div id="xhHint"></div>
      ${extras}
    </div>
  </div>`;
}

function preview(canvas, sprite, zoom) {
  canvas.width = canvas.height = sprite.width;
  canvas.getContext('2d').drawImage(sprite,0,0);
  canvas.style.width = sprite.width * zoom / devicePixelRatio + 'px';
}

export function bindCrosshairStudio(panel, initial, onChange) {
  let current = initial;
  const studio = panel.querySelector('.xhStudio');
  const get = selector => studio.querySelector(selector);
  const status = get('#xhStatus'), code = get('#xhCode');
  const presets = CROSSHAIR_PRESETS.map(p => normalizeCrosshair(p.cfg));
  const buttons = [...studio.querySelectorAll('[data-preset]')];
  const refresh = () => {
    const sprite = buildCrosshairSprite(current, devicePixelRatio);
    const [real,zoom] = studio.querySelectorAll('.xhSample');
    preview(real,sprite,1);
    const fit = Math.max(1, Math.min(6, Math.floor((Math.min(zoom.parentElement.clientWidth,zoom.parentElement.clientHeight)-8)*devicePixelRatio/sprite.width)));
    preview(zoom,sprite,fit);
    zoom.previousElementSibling.textContent = fit > 1 ? '放大 ' + fit + '×' : '原尺寸';
  };
  buttons.forEach((button,i) => {
    preview(button.querySelector('canvas'),buildCrosshairSprite(presets[i],devicePixelRatio),1.5);
    button.onclick = () => sync(presets[i]);
  });
  function sync(cfg, save=true) {
    current = normalizeCrosshair(cfg);
    const c = current;
    refresh();
    status.textContent = '';
    if (!visible(c)) status.textContent = '准星不可见，已保留上次有效设置。';
    else if (save) onChange(c);
    code.value = shareCode(c);
    get('#xhFormat').textContent = code.value.startsWith('DF1:') ? '工坊专用 · 保留精度' : '无畏契约格式';
    get('#xhColor').value = c.color;
    get('#xhHex').textContent = c.color.toUpperCase();
    get('#xhHint').textContent = c.length && c.offset && c.outline && c.outlineOpacity && c.outlineWidth >= c.offset
      ? '小间距容易被描边填满，可关闭下方描边。' : '间距为 0 时十字相连，臂长为 0 时隐藏内线。';
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',JSON.stringify(c) === JSON.stringify(presets[i])));
    for (const b of studio.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed',b.dataset.color === c.color);
    for (const b of studio.querySelectorAll('[data-layer]')) {
      const enabled = c[b.dataset.layer];
      b.setAttribute('aria-pressed',enabled);
      b.nextElementSibling.hidden = !enabled;
    }
    for (const input of studio.querySelectorAll('[data-key]')) {
      const value = c[input.dataset.key];
      input.value = value;
      input.parentElement.querySelector('output').value = input.step === '0.01' ? Math.round(value*100)+'%' : value;
    }
  }
  studio.oninput = e => {
    const el = e.target;
    if (el.dataset.key) sync({...current,[el.dataset.key]:el.valueAsNumber});
    if (el.id === 'xhColor') sync({...current,color:el.value});
  };
  studio.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const {step,layer,color,bg} = b.dataset;
    if (step) {
      const input = b.parentElement.querySelector('input');
      input.stepUp(+step);
      sync({...current,[input.dataset.key]:input.valueAsNumber});
    }
    if (layer) sync({...current,[layer]:!current[layer]});
    if (color) sync({...current,color});
    if (bg) {
      get('.xhScene').dataset.scene = bg;
      for (const other of studio.querySelectorAll('[data-bg]')) other.setAttribute('aria-pressed',other === b);
    }
  };
  get('#xhImport').onclick = () => {
    const parsed = parseCode(code.value.trim());
    if (!parsed) { status.textContent = '代码无效，已保留当前准星。'; return; }
    sync(parsed);
    status.textContent = '已导入准星。';
  };
  get('#xhCopy').onclick = async () => {
    if (!visible(current)) return;
    code.value = shareCode(current);
    try {
      await navigator.clipboard.writeText(code.value);
      status.textContent = '已复制当前准星代码。';
    } catch {
      code.focus();
      code.select();
      status.textContent = '已选中代码，按 Ctrl+C 复制。';
    }
  };
  sync(initial,false);
  return refresh;
}
