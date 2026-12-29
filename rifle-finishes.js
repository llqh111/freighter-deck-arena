import * as T from './three.module.js';

export const M4_GHOST_FINISH = 'night-warden';
export const M4_CHAMPIONS_FINISH = 'champions-2024';
export const M4_RECON_FINISH = 'recon';
export const M4_PRIMORDIUM_FINISH = 'primordium';
export const AK_PRISM_FINISH = 'daybreak-prism';
export const AK_EXO_FINISH = 'exo';
export const AK_CHAMPIONS_2021_FINISH = 'champions-2021';

function shape(ctx, points, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

// The split crest is shared by the receiver decal and the elimination badge.
function paintMask(ctx, x, y, scale, bright = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  shape(ctx, [[-27,-18],[-35,-33],[-11,-26],[0,-30],[12,-26],[33,-34],
    [27,-14],[29,2],[18,16],[9,14],[5,25],[-7,25],[-11,15],[-21,17],[-31,1]],
    '#17192c', '#dba76d', 2.4);
  shape(ctx, [[-30,-28],[-13,-21],[-3,-25],[-6,-5],[-16,13],[-24,10],[-28,0]],
    '#ca986a', '#f6c894', 1);
  shape(ctx, [[4,-25],[14,-20],[28,-29],[23,-12],[25,0],[16,10],[7,6],[10,-4]],
    '#6e88b6', '#afc5e3', 1);
  shape(ctx, [[-7,-24],[0,-29],[5,-24],[0,-8]], '#f1c490');
  shape(ctx, [[-24,-11],[-8,-8],[-14,-3],[-22,-5]], '#292031');
  shape(ctx, [[10,-8],[23,-13],[21,-6],[13,-3]], '#25233b');
  shape(ctx, [[-22,-9],[-12,-7],[-16,-5],[-21,-6]], bright ? '#fff0c6' : '#ff9a43');
  shape(ctx, [[12,-7],[21,-10],[19,-6],[14,-5]], bright ? '#fff0c6' : '#ff9a43');
  shape(ctx, [[-13,12],[-10,3],[-5,10],[5,10],[10,2],[13,12],[5,20],[-5,20]],
    '#e5c29a', '#6c483d', 1);
  shape(ctx, [[-8,15],[7,15]], null, '#33273a', 1.8);
  ctx.restore();
}

function rifleAtlas(draw) {
  // The atlas projects onto both sides in mounted model space, so the finish
  // stays aligned when the existing magazine and bolt groups animate.
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 336;
  const ctx = canvas.getContext('2d');
  ctx.lineJoin = 'round';
  draw(ctx, canvas);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function paintGhost(ctx, canvas) {
  const glaze = ctx.createLinearGradient(0, 54, 0, 252);
  glaze.addColorStop(0, '#8696be');
  glaze.addColorStop(.30, '#53658d');
  glaze.addColorStop(.56, '#334064');
  glaze.addColorStop(.75, '#292c4b');
  glaze.addColorStop(1, '#171b31');
  ctx.fillStyle = glaze;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Dark suppressor, blue handguard, pale receiver, and dark grip.
  shape(ctx, [[0,72],[215,72],[238,93],[230,136],[0,142]], '#252c4a');
  shape(ctx, [[217,79],[635,78],[610,149],[230,166],[209,133]], '#3c4a75');
  shape(ctx, [[600,88],[865,88],[930,121],[891,160],[635,166],[595,146]],
    '#7588b0', '#adbbd6', 2);
  shape(ctx, [[752,177],[958,159],[1130,165],[1200,192],[1200,336],[858,336]],
    '#262b48');
  shape(ctx, [[923,102],[1106,102],[1152,115],[1144,147],[1096,144],[942,147]],
    '#62749e', '#9badd1', 2);

  shape(ctx, [[2,120],[185,119],[226,115],[259,102],[535,102],[577,122],[680,122]], null, '#d7a673', 3.2);
  shape(ctx, [[6,126],[181,126],[230,122],[263,110],[526,110],[572,130],[674,130]], null, '#7d604f', 1.6);
  shape(ctx, [[810,122],[881,122],[903,130],[1110,130],[1150,116]], null, '#e1ad77', 3);
  shape(ctx, [[243,144],[406,139],[482,141],[554,133],[585,149],[628,149]], null, '#96b8d6', 2);
  shape(ctx, [[28,132],[166,132],[194,128]], null, '#7e9cc4', 1.6);
  for (let i = 0; i < 12; i++) {
    const x = 276 + i * 25;
    shape(ctx, [[x,128],[x+11,116],[x+17,116],[x+6,128]], i % 3 ? '#6679a7' : '#cf9f76');
  }
  for (const x of [34, 45, 56, 171, 182, 193]) {
    shape(ctx, [[x,81],[x,138]], null, '#647397', 2.1);
  }

  // Repeated ward marks on the magazine face and an angular lacquer inlay.
  shape(ctx, [[637,170],[710,166],[733,202],[711,280],[683,312],[626,321],[609,276]],
    '#424d73', '#8e9ec3', 2.3);
  shape(ctx, [[642,185],[686,183],[710,213],[688,285],[656,310]], null, '#d7a26c', 2.6);
  for (let i = 0; i < 4; i++) {
    const y = 214 + i * 16;
    shape(ctx, [[646-i*3,y],[668-i*3,y-7],[681-i*3,y-2]], null, '#889cc7', 2);
  }
  shape(ctx, [[622,297],[649,301],[670,294]], null, '#e2ad73', 2);
  shape(ctx, [[674,92],[739,85],[803,93],[820,121],[794,152],[697,153],[660,136]],
    '#263752', '#dda96f', 2.6);
  shape(ctx, [[674,96],[737,91],[799,98],[812,120],[789,145],[701,148],[669,133]],
    '#363853', '#768db6', 1.5);
  paintMask(ctx, 741, 121, .89);
}

function paintPrism(ctx, canvas) {
  const base = ctx.createLinearGradient(0, 51, 0, 305);
  base.addColorStop(0, '#454d60');
  base.addColorStop(.32, '#273343');
  base.addColorStop(1, '#15252e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  shape(ctx, [[345,75],[458,71],[536,90],[610,89],[570,132],[404,138],[373,124]],
    '#a3b9ba', '#d9e8e0', 1.7);
  shape(ctx, [[439,92],[602,92],[558,129],[425,126]], '#495969');
  shape(ctx, [[459,96],[565,96],[546,112],[440,112]], '#cbdad6');
  shape(ctx, [[541,75],[847,69],[890,97],[846,129],[664,133],[594,147],[546,121]],
    '#eff3e4', '#f6fbec', 2);
  shape(ctx, [[562,116],[617,97],[804,96],[839,78],[872,86],[857,115],[812,134],[620,136],[590,142]],
    '#586879');
  shape(ctx, [[571,103],[609,88],[771,88],[794,81],[839,81]], null, '#2d6773', 6);
  shape(ctx, [[575,102],[611,89],[771,89],[794,82],[837,82]], null, '#53ffec', 2.6);
  shape(ctx, [[616,121],[676,105],[786,105],[822,92],[852,93]], null, '#c2a372', 3);
  shape(ctx, [[797,111],[823,100],[842,101],[829,112],[806,117]], '#39e8d3');

  shape(ctx, [[854,94],[961,101],[1007,115],[1139,115],[1161,124],[1155,169],[1115,177],
    [1033,153],[927,147],[882,129]], '#cecec4', '#f6f7e8', 2);
  shape(ctx, [[916,111],[981,119],[1028,137],[1139,138],[1140,152],[1032,148],[976,131],[907,127]],
    '#49596a');
  shape(ctx, [[970,119],[1024,135],[1129,136]], null, '#73eada', 2.6);

  shape(ctx, [[633,166],[724,158],[700,230],[646,300],[572,325],[544,314],[578,257],[600,204]],
    '#83959e', '#c9d5cd', 2);
  shape(ctx, [[631,177],[704,176],[672,243],[615,300],[558,314],[584,272],[636,226]],
    '#c6d3cc', '#e5e9da', 1.8);
  shape(ctx, [[682,184],[649,237],[610,276],[590,300]], null, '#315661', 6);
  shape(ctx, [[682,184],[649,237],[610,276],[590,300]], null, '#56efde', 2.5);
  for (const [x, y] of [[624,198],[613,220],[602,240],[586,261]]) {
    shape(ctx, [[x,y],[x+26,y-5],[x+21,y+3],[x-3,y+7]], '#576774');
  }
  for (let i = 0; i < 3; i++) {
    const x = 691 + i * 13;
    shape(ctx, [[x,119],[x+6,111],[x+12,111],[x+6,119]], '#8fe6d6');
  }
}

function paintChampions2024(ctx, canvas) {
  // Obsidian carbon-black base with subtle metallic sheen
  const base = ctx.createLinearGradient(0, 50, 0, 310);
  base.addColorStop(0, '#23222a');
  base.addColorStop(.36, '#15141a');
  base.addColorStop(1, '#0c0b10');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Matte obsidian suppressor, handguard, receiver, and grip panels
  shape(ctx, [[0,72],[215,72],[238,93],[230,136],[0,142]], '#17161d');
  shape(ctx, [[217,79],[635,78],[610,149],[230,166],[209,133]], '#1f1d26', '#4a3d24', 1.6);
  shape(ctx, [[600,88],[865,88],[930,121],[891,160],[635,166],[595,146]],
    '#292530', '#d8a648', 2.2);
  shape(ctx, [[752,177],[958,159],[1130,165],[1200,192],[1200,336],[858,336]], '#141319');
  shape(ctx, [[923,102],[1106,102],[1152,115],[1144,147],[1096,144],[942,147]],
    '#24202b', '#c9973b', 2);

  // Signature Champions 2024 brushed championship gold trim & geometric facets
  shape(ctx, [[2,118],[185,118],[226,114],[259,101],[535,101],[577,121],[680,121]], null, '#f2c252', 3.4);
  shape(ctx, [[810,120],[881,120],[903,128],[1110,128],[1150,114]], null, '#f2c252', 3.2);
  shape(ctx, [[243,144],[406,139],[482,141],[554,133],[585,149],[628,149]], null, '#ffcf6b', 2.2);
  shape(ctx, [[28,131],[166,131],[194,127]], null, '#ffd97d', 1.8);

  // Diagonal championship gold chevrons on handguard & suppressor vents
  for (let i = 0; i < 12; i++) {
    const x = 276 + i * 25;
    shape(ctx, [[x,128],[x+11,116],[x+17,116],[x+6,128]], i % 3 ? '#c89535' : '#ffdf85');
  }
  for (const x of [34, 45, 56, 171, 182, 193]) {
    shape(ctx, [[x,81],[x,138]], null, '#b8872d', 2.1);
  }

  // Gold-framed magazine with Champions angular diamond facets
  shape(ctx, [[637,170],[710,166],[733,202],[711,280],[683,312],[626,321],[609,276]],
    '#1f1c24', '#d9a441', 2.4);
  shape(ctx, [[642,185],[686,183],[710,213],[688,285],[656,310]], null, '#ffcf5c', 2.6);
  for (let i = 0; i < 4; i++) {
    const y = 214 + i * 16;
    shape(ctx, [[646-i*3,y],[668-i*3,y-7],[681-i*3,y-2]], null, '#f2bd4e', 2.1);
  }

  // Receiver VCT Champions diamond emblem
  shape(ctx, [[674,92],[739,85],[803,93],[820,121],[794,152],[697,153],[660,136]],
    '#181620', '#f5c556', 2.8);
  shape(ctx, [[740,94],[768,120],[740,146],[712,120]], '#f2be49', '#ffe8a3', 1.6);
  shape(ctx, [[740,104],[756,120],[740,136],[724,120]], '#231e29');
}

function paintReconCrest(ctx, x, y, scale, bright = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  // Tactical "Connore Industries" shield/wing emblem
  shape(ctx, [[-18,-18],[18,-18],[16,4],[0,20],[-16,4]],
    bright ? '#2a3027' : '#1b1d19', bright ? '#d8cb94' : '#c8ba84', 1.8);
  shape(ctx, [[-13,-13],[13,-13],[11,2],[0,13],[-11,2]], '#2c2f28');
  shape(ctx, [[-10,-9],[-3,-9],[-3,3],[-7,0]], bright ? '#efe3af' : '#b7aa74');
  shape(ctx, [[3,-9],[10,-9],[7,0],[3,3]], bright ? '#efe3af' : '#b7aa74');
  shape(ctx, [[-3,-10],[3,-10],[2,8],[0,11],[-2,8]], bright ? '#85ff9f' : '#c9bc84');
  ctx.restore();
}

function paintRecon(ctx, canvas) {
  // Base muted tactical olive-drab / coyote-tan military coating (two-tone with charcoal front)
  const base = ctx.createLinearGradient(0, 56, 0, 290);
  base.addColorStop(0, '#a39a6e');
  base.addColorStop(.28, '#8b835b');
  base.addColorStop(.60, '#726b49');
  base.addColorStop(1, '#262825');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal brushed-metal / matte anodized sheen bands
  ctx.fillStyle = 'rgba(255, 248, 220, 0.06)';
  ctx.fillRect(0, 84, canvas.width, 16);
  ctx.fillStyle = 'rgba(18, 20, 18, 0.14)';
  ctx.fillRect(0, 148, canvas.width, 18);

  // 1. Suppressor (x: 0..238): olive-tan body, knurled charcoal locking collar, slotted pill vents
  shape(ctx, [[0,74],[206,74],[216,84],[216,136],[206,142],[0,142]], '#877f58', '#5c563c', 1.6);
  shape(ctx, [[0,80],[206,80],[206,96],[0,96]], '#9f966a');
  shape(ctx, [[0,126],[206,126],[206,141],[0,141]], '#655f41');
  // Muzzle tip ring & double row of dark pill-shaped slotted vents
  shape(ctx, [[0,74],[16,74],[16,142],[0,142]], '#474538');
  for (const x of [36, 62, 88]) {
    shape(ctx, [[x,96],[x+18,96],[x+18,104],[x,104]], '#1c1e1b', '#514d37', 1);
    shape(ctx, [[x,112],[x+18,112],[x+18,120],[x,120]], '#1c1e1b', '#514d37', 1);
  }
  // Micro-stencil bar on suppressor body
  ctx.fillStyle = 'rgba(240, 234, 205, 0.72)';
  ctx.fillRect(122, 106, 48, 3);
  ctx.fillStyle = 'rgba(30, 32, 28, 0.60)';
  ctx.fillRect(122, 112, 34, 2);
  // Knurled charcoal-black locking collar at base of suppressor
  shape(ctx, [[196,72],[236,78],[238,142],[196,144]], '#202322', '#101211', 1.8);
  for (let x = 202; x <= 230; x += 6) {
    shape(ctx, [[x,76],[x,140]], null, '#3b3f3d', 2);
  }

  // 2. Front Handguard & Rails (x: 224..635): matte charcoal-black tactical shroud + tan upper strip
  shape(ctx, [[224,76],[635,76],[614,154],[228,166],[214,132]], '#1f2224', '#141618', 2);
  // Top chamfered Picatinny rail teeth
  shape(ctx, [[232,72],[632,72],[632,88],[232,88]], '#292d30');
  for (let x = 244; x < 620; x += 18) {
    shape(ctx, [[x,74],[x+10,74],[x+10,85],[x,85]], '#151718');
  }
  // Thin olive-tan tactical bridge strip echoing Recon Phantom's two-tone seam
  shape(ctx, [[252,92],[588,92],[606,102],[246,102]], '#77704d', '#4f4a32', 1.2);
  // Modular slotted dark side rail panels & cooling cuts
  shape(ctx, [[248,112],[572,112],[566,144],[244,148]], '#16181a', '#35393c', 1.5);
  for (let i = 0; i < 6; i++) {
    const x = 264 + i * 48;
    shape(ctx, [[x,119],[x+32,119],[x+30,136],[x-2,136]], '#262a2d', '#111314', 1.2);
    // Subtle recessed rail bolt pin
    shape(ctx, [[x+37,125],[x+41,125],[x+41,129],[x+37,129]], '#6f6b56');
  }
  // Side charging latch / forward assist block (charcoal)
  shape(ctx, [[262,98],[296,98],[300,111],[258,111]], '#2d3134', '#9e966c', 1.3);

  // 3. Upper & Lower Receiver (x: 595..930): crisp khaki-olive / FDE tactical armor
  shape(ctx, [[600,82],[870,82],[932,118],[894,162],[618,166],[592,140]],
    '#898159', '#4a4530', 2);
  // Highlight bevel across upper receiver
  shape(ctx, [[608,86],[866,86],[892,102],[606,102]], '#a69d71');
  // Shadowed lower receiver bevel & magwell lip
  shape(ctx, [[616,142],[894,142],[884,164],[622,165]], '#686142');
  // Top continuous Picatinny rail across receiver
  shape(ctx, [[604,72],[882,72],[882,84],[604,84]], '#262a2d');
  for (let x = 616; x < 874; x += 18) {
    shape(ctx, [[x,74],[x+10,74],[x+10,82],[x,82]], '#151718');
  }
  // Three angled diagonal rear receiver serrations/vents
  for (let i = 0; i < 3; i++) {
    const x = 804 + i * 16;
    shape(ctx, [[x,96],[x+7,96],[x-5,126],[x-12,126]], '#242725', '#57523a', 1);
  }
  // Dark tactical controls (bolt release, selector switch, pins)
  shape(ctx, [[664,128],[682,128],[680,150],[662,150]], '#232628', '#141617', 1);
  shape(ctx, [[782,138],[812,134],[815,146],[785,150]], '#222526', '#111314', 1);
  for (const [px, py] of [[650,154],[762,154],[846,144]]) {
    ctx.fillStyle = '#242728';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Horizontal "CONNORE INDUSTRIES" micro-stencil + shield crest on mid-receiver
  ctx.fillStyle = 'rgba(24, 26, 23, 0.78)';
  ctx.fillRect(692, 92, 74, 4);
  ctx.fillStyle = 'rgba(240, 233, 204, 0.65)';
  ctx.fillRect(692, 98, 52, 2);
  paintReconCrest(ctx, 730, 124, 0.92, false);

  // 4. Magazine (x: 609..733, y: 166..321): matte dark charcoal ribbed box mag + olive-tan flared baseplate
  shape(ctx, [[634,166],[714,166],[732,202],[711,284],[685,314],[624,322],[608,278]],
    '#202326', '#111314', 2.2);
  // Subtle ribbed side face
  for (let i = 0; i < 3; i++) {
    const y = 200 + i * 24;
    shape(ctx, [[620-i*3,y],[714-i*4,y-8],[710-i*4,y+2],[617-i*3,y+10]], '#303438', '#151719', 1);
  }
  // Flared khaki-olive tactical mag-pull baseplate loop at bottom
  shape(ctx, [[616,282],[698,270],[692,312],[622,324]], '#8c845a', '#4a452e', 2);
  shape(ctx, [[628,296],[682,288],[678,308],[628,314]], '#1e2123');

  // 5. Pistol Grip (x: 752..1200, y: 159..336): matte dark charcoal-grey polymer with waffle pads
  shape(ctx, [[752,175],[958,159],[1132,165],[1200,192],[1200,336],[844,336]], '#202325');
  for (let i = 0; i < 4; i++) {
    const gx = 824 + i * 16;
    const gy = 208 + i * 24;
    shape(ctx, [[gx,gy],[gx+44,gy-6],[gx+38,gy+8],[gx-6,gy+14]], '#2d3134', '#16181a', 1);
  }

  // 6. Skeletal Buttstock (x: 912..1160, y: 96..158): olive-tan frame, dark cheek rest & buttpad, stencil
  shape(ctx, [[918,100],[1124,100],[1156,112],[1152,152],[1098,148],[936,152]],
    '#898159', '#4c4732', 2);
  // Dark charcoal cheek rest on top
  shape(ctx, [[946,96],[1112,96],[1122,110],[940,110]], '#222527', '#131516', 1.4);
  // Dark buffer tube entry & trapezoidal cutout
  shape(ctx, [[908,116],[946,116],[946,136],[908,136]], '#222527');
  shape(ctx, [[978,122],[1088,122],[1078,140],[992,140]], '#1d2022', '#524d36', 1.5);
  // Dark rubber buttpad
  shape(ctx, [[1142,102],[1164,102],[1164,158],[1142,158]], '#1a1c1e');
  // Micro-stencil on lower stock strut
  ctx.fillStyle = 'rgba(240, 234, 205, 0.65)';
  ctx.fillRect(996, 144, 52, 2.5);
}

function paintPrimordiumCrest(ctx, x, y, scale, bright = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  // Sweeping horned volcanic skull silhouette forged in weathered bronze-iron
  shape(ctx, [[-26,-24],[-14,-16],[0,-21],[14,-16],[26,-24],[21,-4],[24,10],[14,22],[6,14],[0,24],[-6,14],[-14,22],[-24,10],[-21,-4]],
    '#241816', bright ? '#ff9d3b' : '#9c7752', 2.0);
  // Tarnished bronze brow & cheekbone bone plates
  shape(ctx, [[-22,-18],[-11,-11],[0,-14],[11,-11],[22,-18],[15,-3],[8,-6],[0,-2],[-8,-6],[-15,-3]],
    '#6e543d', '#b8926a', 1.1);
  // Downward-curving demonic fangs
  shape(ctx, [[-17,6],[-10,4],[-12,18]], '#7d6148', '#c8a076', 0.9);
  shape(ctx, [[17,6],[10,4],[12,18]], '#7d6148', '#c8a076', 0.9);
  // Blazing molten orange-red eyes & central lava core fissure
  const eyeFill = bright ? '#ffe47a' : '#ff5a1f';
  const eyeGlow = bright ? '#fff5c2' : '#ffad38';
  shape(ctx, [[-15,-4],[-5,-1],[-8,5],[-14,2]], eyeFill, eyeGlow, 1.0);
  shape(ctx, [[15,-4],[5,-1],[8,5],[14,2]], eyeFill, eyeGlow, 1.0);
  shape(ctx, [[0,-11],[3,-2],[0,10],[-3,-2]], bright ? '#ffcf4d' : '#ff471a');
  ctx.restore();
}

function paintPrimordium(ctx, canvas) {
  // Deep charred volcanic basalt / obsidian base
  const base = ctx.createLinearGradient(0, 50, 0, 326);
  base.addColorStop(0, '#261b18');
  base.addColorStop(.36, '#171213');
  base.addColorStop(.72, '#110d0f');
  base.addColorStop(1, '#0a080a');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 1. Suppressor (x: 0..238): faceted dark obsidian + tarnished bronze collar + glowing magma vent slits
  shape(ctx, [[0,74],[208,74],[234,90],[230,136],[0,142]], '#171416', '#5e4938', 1.8);
  shape(ctx, [[0,80],[198,80],[204,94],[0,96]], '#262022');
  // Tarnished bronze joint collar
  shape(ctx, [[192,72],[236,78],[236,142],[192,144]], '#5e4736', '#a8835d', 1.8);
  // Fiery molten orange-red magma vents along rear suppressor & underside
  shape(ctx, [[118,104],[182,102],[178,114],[114,116]], '#ff4414', '#ffb838', 1.3);
  shape(ctx, [[128,107],[174,106],[172,111],[126,112]], '#ffe07a');
  shape(ctx, [[62,124],[186,122],[182,132],[68,134]], '#e83410', '#ff8c29', 1.2);

  // 2. Handguard (x: 217..635): tarnished bronze upper bone shroud over segmented dark basalt lower ribs + lava seams
  shape(ctx, [[217,76],[635,76],[614,154],[228,164],[210,132]], '#181416', '#4a392c', 1.8);
  // Sweeping weathered bronze upper shroud
  shape(ctx, [[226,76],[624,76],[606,104],[224,106]], '#6b523d', '#b38d66', 1.5);
  shape(ctx, [[236,80],[614,80],[604,90],[234,90]], '#87694f');
  // Glowing molten magma channel separating upper bronze shroud from dark basalt ribs
  shape(ctx, [[238,105],[598,105]], null, '#ff4814', 4.2);
  shape(ctx, [[242,105],[592,105]], null, '#ffd257', 1.8);
  // Diagonally segmented dark basalt ribs with glowing lava fissures between them
  for (let i = 0; i < 8; i++) {
    const x = 250 + i * 44;
    shape(ctx, [[x,110],[x+30,110],[x+20,148],[x-10,148]], '#1e191b', '#69513d', 1.3);
    shape(ctx, [[x+32,112],[x+24,146]], null, '#ff5018', 2.4);
    shape(ctx, [[x+32,115],[x+26,140]], null, '#ffcf4d', 1.0);
  }

  // 3. Upper & Lower Receiver (x: 595..930): charred iron-bronze frame + molten vents + horned demonic skull crest
  shape(ctx, [[600,82],[870,82],[932,118],[894,162],[618,166],[592,140]],
    '#20191a', '#997553', 2.0);
  // Tarnished bronze upper rail & spine armor
  shape(ctx, [[606,82],[868,82],[892,98],[604,98]], '#6b523d', '#b58e66', 1.4);
  // Molten lava vents glowing along receiver lower edge & under-jaw crevices
  shape(ctx, [[620,148],[876,144],[870,156],[626,158]], '#e63612', '#ff9d38', 1.3);
  shape(ctx, [[636,151],[860,148]], null, '#ffe07a', 1.6);
  shape(ctx, [[804,104],[876,104],[884,116],[812,116]], '#ff4414', '#ffb438', 1.2);
  shape(ctx, [[814,108],[870,108]], null, '#ffe48a', 1.4);
  // Sculpted horned Primordium demonic skull crest on mid-receiver
  paintPrimordiumCrest(ctx, 738, 121, 1.05, true);

  // 4. Magazine (x: 609..733, y: 166..322): armored obsidian ribs + bronze bevels + glowing magma rear spine
  shape(ctx, [[634,166],[714,166],[732,202],[711,284],[685,314],[624,322],[608,278]],
    '#181416', '#7d5f46', 2.2);
  // Overlapping dark iron-bronze armored ribs
  for (let i = 0; i < 4; i++) {
    const y = 188 + i * 28;
    shape(ctx, [[618-i*3,y],[698-i*4,y-8],[694-i*4,y+6],[614-i*3,y+14]], '#2b2220', '#967251', 1.3);
  }
  // Glowing molten magma fissure along rear magazine spine & toe
  shape(ctx, [[700,174],[722,204],[702,280],[676,308]], null, '#ff4814', 4.5);
  shape(ctx, [[700,178],[720,206],[700,278],[678,304]], null, '#ffd65c', 1.8);
  shape(ctx, [[624,306],[682,298],[678,314],[626,320]], '#5e4736', '#ff8c29', 1.4);

  // 5. Pistol Grip (x: 752..1200, y: 159..336): scaly dark basalt with bronze claw accents
  shape(ctx, [[752,175],[958,159],[1132,165],[1200,192],[1200,336],[844,336]], '#171315');
  for (let i = 0; i < 4; i++) {
    const gx = 824 + i * 16;
    const gy = 208 + i * 24;
    shape(ctx, [[gx,gy],[gx+44,gy-6],[gx+38,gy+8],[gx-6,gy+14]], '#2d221f', '#8c694b', 1.2);
  }

  // 6. Skeletal Claw Buttstock (x: 912..1164, y: 96..158): curved bronze ribs + dark basalt + glowing cutout vents
  shape(ctx, [[918,100],[1124,100],[1156,112],[1152,152],[1098,148],[936,152]],
    '#1b1516', '#8a6849', 2.0);
  // Sweeping upper & lower bronze claw ribs
  shape(ctx, [[924,98],[1128,100],[1142,112],[920,112]], '#735740', '#ba936a', 1.4);
  shape(ctx, [[942,140],[1128,138],[1142,152],[936,152]], '#5e4635', '#a37e58', 1.4);
  // Glowing fiery magma cutout vents where stock joins receiver
  shape(ctx, [[944,118],[1088,120],[1076,136],[954,134]], '#e83812', '#ffad38', 1.8);
  shape(ctx, [[958,124],[1072,126]], null, '#ffe48a', 2.2);
  // Jagged bronze-rimmed buttpad
  shape(ctx, [[1138,102],[1164,104],[1162,158],[1136,156]], '#594333', '#b38d66', 1.6);
}

function paintExo(ctx, canvas) {
  // Deep obsidian & anodized slate-indigo cybernetic base (AK-47 planar coordinates)
  const base = ctx.createLinearGradient(0, 52, 0, 326);
  base.addColorStop(0, '#2c2942');
  base.addColorStop(.30, '#181726');
  base.addColorStop(.68, '#101018');
  base.addColorStop(1, '#090910');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle diagonal translucent holographic field wash behind barrel & mag zones
  const holoWash = ctx.createLinearGradient(160, 80, 760, 300);
  holoWash.addColorStop(0, 'rgba(226, 78, 240, 0.22)');
  holoWash.addColorStop(.45, 'rgba(130, 56, 210, 0.14)');
  holoWash.addColorStop(1, 'rgba(255, 102, 230, 0.10)');
  ctx.fillStyle = holoWash;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 1. Split front barrel & gas-tube holographic shroud (x: 110..445)
  shape(ctx, [[120,104],[375,104],[408,128],[375,134],[145,126]], '#2d243b', '#f262e8', 2.2);
  shape(ctx, [[142,110],[364,110],[368,117],[148,117]], '#a84fe8');
  shape(ctx, [[226,80],[392,80],[418,98],[254,98]], '#262338', '#e658df', 2.0);
  shape(ctx, [[236,84],[372,84],[386,90],[248,90]], '#ffb8f6');
  // Small angular front under-lug fin
  shape(ctx, [[320,126],[368,126],[352,158],[332,158]], '#2b1e39', '#ef63e6', 2.0);

  // 2. Handguard (x: 345..612): obsidian armor + slate-indigo upper bevel + 3 diagonal vents
  shape(ctx, [[345,76],[470,71],[548,88],[612,88],[576,136],[394,142],[362,124]],
    '#1b1b29', '#5a547a', 1.8);
  shape(ctx, [[392,90],[598,90],[574,104],[382,104]], '#4d4a6e', '#9b95be', 1.3);
  // Three forward-slanted diagonal vents
  for (let i = 0; i < 3; i++) {
    const x = 414 + i * 24;
    shape(ctx, [[x,94],[x+10,94],[x+22,126],[x+12,126]], '#0c0c14', '#c94cf0', 1.3);
  }
  // Crisp neon magenta circuit trace along lower handguard lip
  shape(ctx, [[358,128],[468,128],[510,118],[596,118]], null, '#f25ce8', 2.6);
  shape(ctx, [[376,78],[474,78],[516,86],[592,86]], null, '#b84ff5', 2.0);

  // 3. Upper & Lower Receiver (x: 540..892): slate-indigo armor + lilac-chrome spine + glowing core chamber
  shape(ctx, [[540,74],[852,69],[894,98],[848,136],[660,138],[592,150],[544,122]],
    '#201f31', '#6e6896', 2.0);
  // Anodized slate-indigo mid plate
  shape(ctx, [[560,104],[838,104],[878,118],[856,132],[612,134],[582,140]],
    '#4f4b73', '#9690be', 1.5);
  // Pale lilac-chrome specular top spine / rail crest
  shape(ctx, [[548,74],[848,70],[860,82],[556,84]], '#8c87b0', '#dcd9f0', 1.6);
  // Elongated recessed neon magenta-pink plasma core chamber
  shape(ctx, [[564,87],[768,85],[778,99],[572,102]], '#120b1d', '#7b2cbf', 2.0);
  shape(ctx, [[572,90],[760,89],[765,97],[577,98]], '#f03cd8');
  shape(ctx, [[580,92],[748,91],[752,95],[584,96]], '#ffd6fa');
  // Secondary glowing accent slit behind main chamber
  shape(ctx, [[786,87],[834,87],[840,97],[792,97]], '#1a0e29', '#b847ef', 1.5);
  shape(ctx, [[792,90],[828,90],[832,94],[796,94]], '#ff5be4');
  // Circuit trim lines along receiver flank
  shape(ctx, [[566,118],[642,118],[668,128],[846,128]], null, '#d946ef', 2.2);
  shape(ctx, [[798,109],[846,109],[862,118]], null, '#f26ae8', 1.8);

  // 4. Curved AK Banana Magazine (x: 544..724, y: 158..325): obsidian core + stepped holographic plates
  shape(ctx, [[632,164],[724,158],[700,232],[646,302],[570,326],[544,314],[578,256],[602,202]],
    '#14131f', '#5a4d78', 2.2);
  // Two slanted dark slate locking ribs near magwell
  for (const [y1, y2] of [[176,172],[196,192]]) {
    shape(ctx, [[618,y1],[712,y2],[707,y2+9],[612,y1+9]], '#2e2b42', '#706896', 1.2);
  }
  // Stepped geometric holographic magenta-pink plates wrapping front spine & toe
  for (let i = 0; i < 4; i++) {
    const t = i * 28;
    const x0 = 612 - i * 16;
    const y0 = 208 + t;
    shape(ctx, [[x0,y0],[x0+46,y0-6],[x0+38,y0+16],[x0-8,y0+22]], '#2c183c', '#f05ce8', 2.0);
    shape(ctx, [[x0+4,y0+6],[x0+34,y0+2]], null, '#ffb8f8', 1.5);
  }
  // Bright glowing bottom toe fin
  shape(ctx, [[546,312],[596,294],[644,300],[574,326]], '#3c1b4a', '#ff64e8', 2.4);
  shape(ctx, [[560,310],[620,300]], null, '#ffd6fa', 1.6);

  // 5. Pistol Grip region (x: 748..888, y: 156..298)
  shape(ctx, [[752,158],[822,158],[862,238],[832,262],[778,196]], '#161522', '#c84ee8', 1.8);
  shape(ctx, [[756,162],[802,162],[814,174],[766,174]], '#a8a2cc', '#e2dff2', 1.2);

  // 6. Angular Skeleton Stock (x: 854..1162, y: 94..180): slate-indigo spine, lilac top edge, magenta cutout
  shape(ctx, [[854,94],[966,100],[1012,112],[1142,112],[1164,122],[1156,174],[1112,180],
    [1028,154],[922,148],[878,128]], '#1d1c2b', '#7b6fa0', 2.0);
  // Bright lilac-silver upper stock tube highlight
  shape(ctx, [[862,96],[1138,113],[1134,124],[866,108]], '#5e5984', '#dad6f2', 1.5);
  // Hollowed polygonal cutout window traced in glowing magenta-purple
  shape(ctx, [[942,126],[1088,128],[1080,148],[974,142]], '#0c0b13', '#ef58e6', 2.2);
  // Glowing magenta rear buttplate accent & lower blade fin
  shape(ctx, [[1126,114],[1154,118],[1148,166],[1120,164]], '#2d193d', '#ff64e8', 2.2);
  shape(ctx, [[982,152],[1108,164],[1148,170],[1108,178],[1018,162]], '#351845', '#f25ce8', 2.0);
}

function paintChampionsSpark(ctx, x, y, r, bright = false) {
  ctx.save();
  ctx.translate(x, y);
  // Subtle dark circular emblem recess
  ctx.fillStyle = '#101116';
  ctx.strokeStyle = bright ? '#ffe48a' : '#d8a43b';
  ctx.lineWidth = Math.max(1.2, r * 0.11);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iconic 8-pointed VCT Champions Spark star
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const rad = i % 2 === 0 ? (i % 4 === 0 ? r * 0.96 : r * 0.68) : r * 0.24;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = bright ? '#ffe278' : '#f2c14e';
  ctx.fill();
  ctx.strokeStyle = '#fff3bf';
  ctx.lineWidth = Math.max(0.8, r * 0.06);
  ctx.stroke();

  // Small dark center diamond cutout
  shape(ctx, [[0,-r*0.18],[r*0.18,0],[0,r*0.18],[-r*0.18,0]], '#16151c');
  ctx.restore();
}

function paintChampions2021(ctx, canvas) {
  // Deep matte obsidian-charcoal rifle base (preserves exact standard AK-47 silhouette)
  const base = ctx.createLinearGradient(0, 50, 0, 326);
  base.addColorStop(0, '#202128');
  base.addColorStop(.34, '#14151b');
  base.addColorStop(.72, '#0f1015');
  base.addColorStop(1, '#090a0e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle metallic gold linear gradient reused for championship shards
  const goldGrad = ctx.createLinearGradient(160, 70, 1120, 290);
  goldGrad.addColorStop(0, '#c8922e');
  goldGrad.addColorStop(.28, '#f4c856');
  goldGrad.addColorStop(.52, '#ffe07c');
  goldGrad.addColorStop(.78, '#d9a137');
  goldGrad.addColorStop(1, '#f0be4d');

  // 1. Barrel, Flash Hider & Front Sight (x: 110..410): black barrel, 2 gold muzzle rings, gold front sight + red tip
  shape(ctx, [[110,104],[408,104],[408,134],[110,134]], '#16171d');
  shape(ctx, [[210,80],[405,80],[405,104],[210,104]], '#1b1c23');
  // Two crisp gold rings around the muzzle / flash-hider collar
  shape(ctx, [[136,102],[145,102],[145,134],[136,134]], '#f2c14e', '#ffe48c', 0.9);
  shape(ctx, [[156,102],[165,102],[165,134],[156,134]], '#dca539', '#ffe082', 0.9);
  // Solid metallic gold angular front sight base & shroud
  shape(ctx, [[172,62],[214,62],[226,108],[168,108]], goldGrad, '#ffe48a', 1.4);
  shape(ctx, [[184,72],[204,72],[208,102],[180,102]], '#17181f');
  // Crimson-red accent at top tip of front sight post
  shape(ctx, [[180,46],[206,46],[204,63],[182,63]], '#e62238', '#ff5468', 1.1);
  // Subtle diagonal gold streak along gas block
  shape(ctx, [[256,84],[318,84],[302,102],[242,102]], '#d8a136', '#f7cf68', 1.0);

  // 2. Handguard (x: 345..612): matte black upper with bold diagonal gold shards + metallic silver-grey lower
  shape(ctx, [[345,74],[468,70],[546,86],[610,86],[586,112],[364,112]], '#14151b', '#3a3730', 1.4);
  // Bold diagonal metallic gold chevron shards sweeping across upper handguard
  shape(ctx, [[376,78],[414,76],[442,110],[404,110]], goldGrad, '#ffe48a', 1.1);
  shape(ctx, [[444,74],[476,74],[508,110],[474,110]], '#d69d33', '#f5cb62', 1.0);
  shape(ctx, [[512,84],[538,86],[566,110],[540,110]], goldGrad, '#ffe284', 1.0);
  // Light metallic silver-grey lower handguard hardware section
  shape(ctx, [[362,112],[596,112],[574,142],[394,144],[364,126]], '#adb4bf', '#d5dbe6', 1.6);
  shape(ctx, [[372,114],[588,114],[580,124],[370,124]], '#c8ced8');
  shape(ctx, [[384,132],[578,132],[572,142],[394,143]], '#7b828e');
  // Crisp thin gold separation accent along handguard seam
  shape(ctx, [[366,111],[592,111]], null, '#f0be4d', 1.8);

  // 3. Upper & Lower Receiver (x: 540..894): matte black + shattered gold diagonals + VCT Spark + "CHAMPIONS"
  shape(ctx, [[540,72],[854,68],[894,98],[850,138],[660,140],[592,150],[544,122]],
    '#14151b', '#4d4129', 1.8);
  // Sleek dark gunmetal dust cover bevel & crisp gold top hairline
  shape(ctx, [[550,74],[848,70],[862,82],[556,84]], '#262832', '#525666', 1.1);
  shape(ctx, [[554,75],[846,72]], null, '#f2c14e', 1.6);
  // Shattered diagonal black-and-gold stripes behind & around receiver text
  shape(ctx, [[552,114],[588,88],[612,88],[576,122]], '#cfa037');
  shape(ctx, [[630,138],[678,86],[704,86],[656,138]], '#262328', '#c89532', 1.1);
  shape(ctx, [[696,138],[746,84],[772,84],[722,138]], '#322b22', '#e0ac3f', 1.2);
  shape(ctx, [[764,138],[814,84],[838,84],[788,138]], '#242126', '#d49d34', 1.1);
  shape(ctx, [[828,136],[866,92],[884,100],[848,138]], goldGrad, '#ffe48a', 1.2);

  // Gold VCT Champions Spark emblem near upper-front receiver
  paintChampionsSpark(ctx, 608, 102, 13.5, true);

  // Iconic stylized gold "CHAMPIONS" lettering along the receiver flank (reads forward in 1st person)
  ctx.save();
  ctx.font = 'italic 900 22px "Arial Black", "Impact", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = '#0c0d11';
  ctx.strokeText('CHAMPIONS', 640, 115);
  const textGrad = ctx.createLinearGradient(640, 102, 640, 128);
  textGrad.addColorStop(0, '#fff1a8');
  textGrad.addColorStop(.45, '#ffd44c');
  textGrad.addColorStop(1, '#d99824');
  ctx.fillStyle = textGrad;
  ctx.fillText('CHAMPIONS', 640, 115);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = '#fff4c4';
  ctx.strokeText('CHAMPIONS', 640, 115);
  ctx.restore();

  // Sharp crimson-red tactical accents on receiver (rear sight trim + selector pin)
  shape(ctx, [[562,72],[586,72],[584,79],[564,79]], '#e62238');
  ctx.fillStyle = '#e62238';
  ctx.beginPath();
  ctx.arc(768, 135, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff6b7c';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // 4. Curved AK Banana Magazine (x: 544..724, y: 158..326): matte black + diagonal metallic gold shards + red toe tip
  shape(ctx, [[632,164],[724,158],[700,232],[646,302],[570,326],[544,314],[578,256],[602,202]],
    '#14151b', '#4d3e24', 2.0);
  // Diagonal gold geometric stripes cascading down the magazine curve
  shape(ctx, [[616,178],[714,168],[708,186],[608,196]], goldGrad, '#ffe48a', 1.1);
  shape(ctx, [[600,214],[698,198],[690,218],[592,234]], '#d89f33', '#f7cf68', 1.1);
  shape(ctx, [[584,252],[678,234],[668,254],[574,272]], goldGrad, '#ffe48a', 1.1);
  shape(ctx, [[564,290],[652,272],[642,290],[554,306]], '#cf962e', '#f5cb62', 1.1);
  // Tiny crimson-red accent at front-bottom tip of magazine baseplate
  shape(ctx, [[546,308],[576,302],[580,316],[556,322]], '#e62238', '#ff5b6f', 1.1);

  // 5. Pistol Grip (x: 748..888, y: 156..298): metallic silver-grey outer grip + dark charcoal inner frame
  shape(ctx, [[752,158],[822,158],[862,238],[832,262],[778,196]], '#adb4bf', '#d5dbe6', 1.6);
  shape(ctx, [[764,168],[812,168],[846,236],[826,250],[784,194]], '#c4cad4');
  // Dark inner trigger guard & thin gold collar where grip joins receiver
  shape(ctx, [[746,154],[782,154],[776,178],[746,178]], '#16171d');
  shape(ctx, [[760,158],[820,158],[824,165],[762,165]], '#f2c14e');

  // 6. Fixed Buttstock (x: 854..1164, y: 94..180): crimson neck slash + sweeping gold bands + red rivet + silver buttpad
  shape(ctx, [[854,94],[966,100],[1012,112],[1142,112],[1164,122],[1156,174],[1112,180],
    [1028,154],[922,148],[878,128]], '#14151b', '#4d4027', 1.8);
  // Signature diagonal crimson-red slash at the front neck of the stock
  shape(ctx, [[876,97],[896,98],[920,145],[898,142]], '#e62238', '#ff5c70', 1.2);
  // Sweeping diagonal metallic gold bands across upper & middle stock
  shape(ctx, [[916,100],[966,102],[1034,148],[984,146]], goldGrad, '#ffe48a', 1.2);
  shape(ctx, [[990,108],[1052,112],[1118,154],[1066,154]], '#d9a034', '#f8d26e', 1.2);
  shape(ctx, [[1064,113],[1100,113],[1132,140],[1108,140]], goldGrad, '#ffe48a', 1.1);
  // Small angular gold triangular shards in matte black lower-rear corner
  shape(ctx, [[1046,160],[1080,156],[1068,172]], '#f0be4d');
  shape(ctx, [[1090,164],[1116,158],[1110,176]], '#d69c32');
  // Circular crimson-red rivet dot near upper-rear corner of the stock
  ctx.fillStyle = '#e62238';
  ctx.beginPath();
  ctx.arc(1108, 124, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff6b7c';
  ctx.lineWidth = 1.0;
  ctx.stroke();
  // Light metallic silver-grey rear buttpad
  shape(ctx, [[1132,113],[1162,120],[1155,174],[1128,176]], '#b0b7c2', '#dce1ea', 1.6);
  shape(ctx, [[1138,116],[1154,120],[1149,170],[1134,172]], '#cad0da');
}

export function createRifleFinish(buckets, finish) {
  const isRecon = finish === M4_RECON_FINISH;
  const isPrimordium = finish === M4_PRIMORDIUM_FINISH;
  const isExo = finish === AK_EXO_FINISH;
  const isChamp21 = finish === AK_CHAMPIONS_2021_FINISH;
  const painter = finish === AK_PRISM_FINISH ? paintPrism
    : isExo ? paintExo
    : isChamp21 ? paintChampions2021
    : isPrimordium ? paintPrimordium
    : finish === M4_CHAMPIONS_FINISH ? paintChampions2024
    : isRecon ? paintRecon
    : paintGhost;
  const atlas = rifleAtlas(painter);
  const variants = new Map();
  const originals = new Map();
  for (const mesh of [...buckets.body, ...buckets.mag, ...buckets.action, ...buckets.trigger]) {
    const original = mesh.material;
    originals.set(mesh, original);
    if (variants.has(original)) continue;
    const painted = original.clone();
    painted.roughness = isRecon ? .48 : isExo ? .28 : isChamp21 ? .30 : isPrimordium ? .34 : .36;
    painted.metalness = isRecon ? .28 : isExo ? .44 : isChamp21 ? .46 : isPrimordium ? .42 : .32;
    painted.onBeforeCompile = shader => {
      shader.uniforms.wardAtlas = {value: atlas};
      shader.vertexShader = 'varying vec3 vWardPosition;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvWardPosition = position;'
      );
      shader.fragmentShader = 'uniform sampler2D wardAtlas;\nvarying vec3 vWardPosition;\n' + shader.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 paintUv = vec2((vWardPosition.z + .740) / 1.200, (vWardPosition.y + .186) / .336);
          vec3 pigment = texture2D(wardAtlas, paintUv).rgb;
          float side = smoothstep(.006, .019, abs(vWardPosition.x));
          pigment = mix(pigment * ${isRecon ? '.78' : '.67'}, pigment, side);
          diffuseColor.rgb = pigment * (${isRecon ? '.84 + .38' : '.78 + .52'} * sqrt(max(diffuseColor.rgb, vec3(0.0))));
        `)
        .replace('#include <emissivemap_fragment>', isRecon
          ? '#include <emissivemap_fragment>'
          : isExo
          ? `#include <emissivemap_fragment>
          float magenta = smoothstep(.50, .95, pigment.r) * smoothstep(.42, .94, pigment.b) * (1.0 - smoothstep(.58, .92, pigment.g));
          float hotPink = smoothstep(.82, .98, pigment.r) * smoothstep(.76, .98, pigment.b);
          totalEmissiveRadiance += pigment * (magenta * .58 + hotPink * .42) * (.55 + .45 * side);
        `
          : isPrimordium
          ? `#include <emissivemap_fragment>
          float lava = smoothstep(.70, .98, pigment.r) * (1.0 - smoothstep(.24, .56, pigment.b));
          float ember = smoothstep(.86, .99, pigment.r) * smoothstep(.42, .85, pigment.g) * (1.0 - smoothstep(.28, .58, pigment.b));
          totalEmissiveRadiance += pigment * (lava * .52 + ember * .48) * (.55 + .45 * side);
        `
          : isChamp21
          ? `#include <emissivemap_fragment>
          float champGold = smoothstep(.78, .99, pigment.r) * smoothstep(.56, .90, pigment.g) * (1.0 - smoothstep(.46, .70, pigment.b));
          float champRed = smoothstep(.76, .96, pigment.r) * (1.0 - smoothstep(.22, .44, pigment.g)) * (1.0 - smoothstep(.24, .48, pigment.b));
          totalEmissiveRadiance += pigment * (champGold * .40 + champRed * .22) * (.55 + .45 * side);
        `
          : `#include <emissivemap_fragment>
          float amber = smoothstep(.68, .98, pigment.r) * (1.0 - smoothstep(.13, .34, pigment.b));
          float teal = smoothstep(.65, .95, pigment.g) * (1.0 - smoothstep(.12, .38, pigment.r));
          totalEmissiveRadiance += pigment * (amber + teal) * side * .32;
        `);
    };
    variants.set(original, painted);
  }

  return value => {
    const active = value === finish;
    for (const [mesh, original] of originals) mesh.material = active ? variants.get(original) : original;
  };
}

export function drawRifleBadge(canvas, finish, head, multi) {
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  const prism = finish === AK_PRISM_FINISH;
  const exo = finish === AK_EXO_FINISH;
  const champ21 = finish === AK_CHAMPIONS_2021_FINISH;
  const primordium = finish === M4_PRIMORDIUM_FINISH;
  const champions = finish === M4_CHAMPIONS_FINISH;
  const recon = finish === M4_RECON_FINISH;
  if (prism) {
    const light = head ? '#fff5c8' : '#8affec';
    shape(ctx, [[48,4],[84,25],[71,49],[48,55],[25,49],[12,25]], '#182d35', light, 1.5);
    shape(ctx, [[48,12],[68,23],[62,41],[48,49]], '#4b8a91', '#b4faf1', 1);
    shape(ctx, [[48,12],[48,49],[34,41],[28,23]], '#d0dfd4', '#f1fff7', 1);
    shape(ctx, [[28,23],[48,31],[68,23]], null, light, 1.5);
  } else if (exo) {
    const neon = head ? '#ffd6fa' : '#ff5be4';
    shape(ctx, [[48,3],[82,22],[74,47],[48,55],[22,47],[14,22]], '#141122', neon, 1.7);
    shape(ctx, [[48,9],[74,24],[66,43],[48,49],[30,43],[22,24]], '#2b183d', '#a855f7', 1.1);
    shape(ctx, [[48,15],[63,28],[48,42],[33,28]], '#e642df', '#ffd6fa', 1.2);
    shape(ctx, [[48,21],[55,28],[48,35],[41,28]], '#161124', neon, 1);
  } else if (primordium) {
    const flame = head ? '#ffe47a' : '#ff5e1f';
    shape(ctx, [[48,3],[83,20],[75,49],[48,55],[21,49],[13,20]], '#1a1110', flame, 1.8);
    shape(ctx, [[48,8],[76,22],[69,45],[48,50],[27,45],[20,22]], '#2c1814', '#9e7550', 1.1);
    paintPrimordiumCrest(ctx, 48, 30, 0.88, head);
  } else if (champ21) {
    const gold = head ? '#fff1a8' : '#f2c252';
    shape(ctx, [[48,3],[83,22],[73,50],[48,55],[23,50],[13,22]], '#121318', gold, 1.7);
    shape(ctx, [[22,25],[27,21],[29,34],[24,37]], '#e62238');
    shape(ctx, [[74,25],[69,21],[67,34],[72,37]], '#e62238');
    paintChampionsSpark(ctx, 48, 29, 14.5, head);
  } else if (champions) {
    const gold = head ? '#fff0b3' : '#f2c252';
    shape(ctx, [[48,3],[82,24],[70,51],[26,51],[14,24]], '#181620', gold, 1.6);
    shape(ctx, [[48,10],[69,28],[48,46],[27,28]], '#cfa03a', '#ffe8a3', 1.2);
    shape(ctx, [[48,17],[59,28],[48,39],[37,28]], '#231e29', gold, 1);
  } else if (recon) {
    const accent = head ? '#85ff9f' : '#d5c486';
    shape(ctx, [[48,4],[82,16],[78,42],[48,54],[18,42],[14,16]], '#222620', accent, 1.6);
    shape(ctx, [[48,9],[76,19],[72,39],[48,49],[24,39],[20,19]], null, '#7e7753', 1);
    paintReconCrest(ctx, 48, 30, 0.96, head);
  } else {
    shape(ctx, [[48,3],[78,16],[84,42],[70,54],[26,54],[12,42],[18,16]],
      '#292844', head ? '#ffd190' : '#7699c6', 1.5);
    shape(ctx, [[48,8],[74,19],[79,39],[66,50],[30,50],[17,39],[22,19],[48,8]],
      null, '#ab7e5b', 1);
    paintMask(ctx, 48, 32, .65, head);
  }
  const tally = Math.min(5, Math.max(1, multi || 1));
  for (let i = 0; i < tally; i++) {
    const x = 48 + (i - (tally - 1) / 2) * 9;
    shape(ctx, [[x,55],[x+3,59],[x,63],[x-3,59]], prism ? '#86f5dd' : exo ? (head ? '#ffd6fa' : '#ff5be4') : primordium ? (head ? '#ffe47a' : '#ff5e1f') : champ21 ? (head ? '#fff1a8' : '#f2c252') : recon ? (head ? '#85ff9f' : '#d5c486') : '#ffc184');
  }
}
