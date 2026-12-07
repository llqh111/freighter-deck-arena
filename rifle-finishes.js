import * as T from './three.module.js';

export const M4_GHOST_FINISH = 'night-warden';
export const M4_CHAMPIONS_FINISH = 'champions-2024';
export const AK_PRISM_FINISH = 'daybreak-prism';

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

export function createRifleFinish(buckets, finish) {
  const painter = finish === AK_PRISM_FINISH ? paintPrism
    : finish === M4_CHAMPIONS_FINISH ? paintChampions2024
    : paintGhost;
  const atlas = rifleAtlas(painter);
  const variants = new Map();
  const originals = new Map();
  for (const mesh of [...buckets.body, ...buckets.mag, ...buckets.action, ...buckets.trigger]) {
    const original = mesh.material;
    originals.set(mesh, original);
    if (variants.has(original)) continue;
    const painted = original.clone();
    painted.roughness = .36;
    painted.metalness = .32;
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
          pigment = mix(pigment * .67, pigment, side);
          diffuseColor.rgb = pigment * (.78 + .52 * sqrt(max(diffuseColor.rgb, vec3(0.0))));
        `)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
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
  const champions = finish === M4_CHAMPIONS_FINISH;
  if (prism) {
    const light = head ? '#fff5c8' : '#8affec';
    shape(ctx, [[48,4],[84,25],[71,49],[48,55],[25,49],[12,25]], '#182d35', light, 1.5);
    shape(ctx, [[48,12],[68,23],[62,41],[48,49]], '#4b8a91', '#b4faf1', 1);
    shape(ctx, [[48,12],[48,49],[34,41],[28,23]], '#d0dfd4', '#f1fff7', 1);
    shape(ctx, [[28,23],[48,31],[68,23]], null, light, 1.5);
  } else if (champions) {
    const gold = head ? '#fff0b3' : '#f2c252';
    shape(ctx, [[48,3],[82,24],[70,51],[26,51],[14,24]], '#181620', gold, 1.6);
    shape(ctx, [[48,10],[69,28],[48,46],[27,28]], '#cfa03a', '#ffe8a3', 1.2);
    shape(ctx, [[48,17],[59,28],[48,39],[37,28]], '#231e29', gold, 1);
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
    shape(ctx, [[x,55],[x+3,59],[x,63],[x-3,59]], prism ? '#86f5dd' : '#ffc184');
  }
}
