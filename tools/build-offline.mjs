import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let esbuild;
try {
  esbuild = require('esbuild');
} catch {
  const extra = process.env.ESBUILD_PATH;
  if (extra) esbuild = require(extra);
  else throw new Error('esbuild not found. Install it or set ESBUILD_PATH.');
}

const svgB64 = fs.readFileSync(path.join(root, 'mark.svg')).toString('base64');
const svgDataUri = `data:image/svg+xml;base64,${svgB64}`;
const inlineTypes = {
  ...Object.fromEntries(['draw','catch','light','reverse','heavy','start','spin','return'].map(cue => [`./assets/blackwave/${cue}.wav`, 'audio/wav'])),
  './freighter-sky.webp': 'image/webp',
  './assets/butterfly/mechanical-latch-light.wav': 'audio/wav',
  './assets/butterfly/swish-hard.wav': 'audio/wav',
  ...Object.fromEntries(['draw','latch','open','lock','flip','roll','tap','seat','glide']
    .map(cue => [`./assets/butterfly/recorded-${cue}.wav`, 'audio/wav'])),
  './assets/karambit/low_poly_karambit_bicagi.glb': 'model/gltf-binary',
  './assets/karambit/karambit_default.glb': 'model/gltf-binary',
  './assets/karambit/karambit_skin3.glb': 'model/gltf-binary',
  './assets/karambit/karambit_skin4.glb': 'model/gltf-binary',
  ...Object.fromEntries(['bayonet','karambit'].flatMap(folder =>
    fs.readdirSync(path.join(root,'assets',folder)).filter(file=>/^video-[a-z0-9-]+\.wav$/.test(file))
      .map(file=>[`./assets/${folder}/${file}`, 'audio/wav']))),
  './assets/bayonet/m9_bayonet_fade.glb': 'model/gltf-binary',
  ...Object.fromEntries(['draw','flip','spin','catch','grip','seat','sheen','light','heavy'].map(cue => [`./assets/bayonet/${cue}.wav`, 'audio/wav'])),
  ...Object.fromEntries(['draw','spin','whip','catch','light','heavy'].map(cue => [`./assets/kunai/${cue}.wav`, 'audio/wav'])),
  './assets/guns/ak47.glb': 'model/gltf-binary',
  './assets/guns/m4a1.glb': 'model/gltf-binary',
  './assets/guns/awm.glb': 'model/gltf-binary',
  './assets/guns/mp5.glb': 'model/gltf-binary',
  './assets/guns/deagle.glb': 'model/gltf-binary',
  './assets/guns/sfx/shot_ak47.mp3': 'audio/mpeg',
  './assets/guns/sfx/shot_ak47.wav': 'audio/wav',
  './assets/guns/sfx/shot_m4a1.wav': 'audio/wav',
  './assets/guns/sfx/shot_awm.wav': 'audio/wav',
  './assets/guns/sfx/shot_mp5.wav': 'audio/wav',
  './assets/guns/sfx/deagle_inspect.mp3': 'audio/mpeg',
  './assets/guns/sfx/shot_deagle.wav': 'audio/wav',
  './assets/guns/sfx/click_heavy.wav': 'audio/wav',
  './assets/guns/sfx/click_latch.wav': 'audio/wav',
  './assets/guns/sfx/click_crisp.wav': 'audio/wav',
  './assets/guns/sfx/click_light.wav': 'audio/wav',
  './assets/guns/sfx/gaia/gaia_shot.wav': 'audio/wav',
  './assets/guns/sfx/gaia/gaia_equip.wav': 'audio/wav',
  './assets/guns/sfx/gaia/gaia_mag_out.wav': 'audio/wav',
  './assets/guns/sfx/gaia/gaia_mag_in.wav': 'audio/wav',
  './assets/guns/sfx/gaia/gaia_rack_pull.wav': 'audio/wav',
  './assets/guns/sfx/gaia/gaia_rack_rel.wav': 'audio/wav',
  './assets/guns/sfx/gaia/gaia_kill_1.mp3': 'audio/mpeg',
  './assets/guns/sfx/gaia/gaia_kill_2.mp3': 'audio/mpeg',
  './assets/guns/sfx/gaia/gaia_kill_3.mp3': 'audio/mpeg',
  './assets/guns/sfx/gaia/gaia_kill_4.mp3': 'audio/mpeg',
  './assets/guns/sfx/gaia/gaia_kill_5.mp3': 'audio/mpeg',
  ...Object.fromEntries([1, 2, 3, 4, 5].map(i => [`./assets/guns/sfx/recon/recon_kill_${i}.mp3`, 'audio/mpeg'])),
  ...Object.fromEntries([1, 2, 3, 4, 5].map(i => [`./assets/guns/sfx/champions2021/champions2021_kill_${i}.ogg`, 'audio/ogg'])),
  ...Object.fromEntries(['prime', 'oni', 'forsaken', 'ion', 'champions2024', 'reaver', 'singularity', 'overdrive', 'bubblegum', 'rgx', 'nocturnum', 'ion_awm', 'exo', 'imperium', 'sol', 'primordium'].flatMap(skin => [
    [`./assets/guns/sfx/${skin}/${skin}_shot.wav`, 'audio/wav'],
    [`./assets/guns/sfx/${skin}/${skin}_equip.wav`, 'audio/wav'],
    [`./assets/guns/sfx/${skin}/${skin}_mag_out.wav`, 'audio/wav'],
    [`./assets/guns/sfx/${skin}/${skin}_mag_in.wav`, 'audio/wav'],
    [`./assets/guns/sfx/${skin}/${skin}_rack_pull.wav`, 'audio/wav'],
    [`./assets/guns/sfx/${skin}/${skin}_rack_rel.wav`, 'audio/wav'],
    ...[1, 2, 3, 4, 5].map(i => [`./assets/guns/sfx/${skin}/${skin}_kill_${i}.mp3`, 'audio/mpeg'])
  ])),
  './assets/footsteps/deck_1.wav': 'audio/wav',
  './assets/footsteps/deck_2.wav': 'audio/wav',
  './assets/footsteps/deck_3.wav': 'audio/wav',
  './assets/footsteps/deck_4.wav': 'audio/wav',
  './assets/footsteps/deck_5.wav': 'audio/wav',
  './assets/footsteps/deck_6.wav': 'audio/wav',
  './assets/footsteps/land_deck.wav': 'audio/wav',
  './assets/footsteps/stone_1.ogg': 'audio/ogg',
  './assets/footsteps/stone_2.ogg': 'audio/ogg',
  './assets/footsteps/stone_3.ogg': 'audio/ogg',
  './assets/footsteps/stone_4.ogg': 'audio/ogg',
  './assets/footsteps/stone_5.ogg': 'audio/ogg',
  './assets/footsteps/stone_6.ogg': 'audio/ogg'
};

const offlineAssets = {
  name: 'freighter-offline',
  setup(build) {
    build.onResolve({filter: /\?v=\d+$/}, args => ({
      path: path.resolve(args.resolveDir, args.path.replace(/\?v=\d+$/, ''))
    }));
    build.onLoad({filter: /(?:world|deck-audio|karambit-model|bayonet-model|gun-models)\.js$/}, async args => {
      let contents = await fs.promises.readFile(args.path, 'utf8');
      contents = contents.replace(
        /new URL\(['"](\.\/[^'"]+)['"]\s*,\s*import\.meta\.url\)\.href/g,
        (expression, asset) => {
          const pathKey = asset.replace(/\?v=\d+$/, '');
          if (!inlineTypes[pathKey]) return expression;
          const base64 = fs.readFileSync(path.join(root, pathKey)).toString('base64');
          return JSON.stringify(`data:${inlineTypes[pathKey]};base64,${base64}`);
        }
      );
      return {contents, loader: 'js'};
    });
  }
};

const result = await esbuild.build({
  entryPoints: [path.join(root, 'main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['es2020'],
  write: false,
  plugins: [offlineAssets]
});

const bundleJs = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
const css = fs.readFileSync(path.join(root, 'ui.css'), 'utf8');
const notices = ['THREE-LICENSE.txt', 'assets/butterfly/NOTICE.txt', 'assets/karambit/NOTICE.txt', 'assets/video-melee-notice.txt', 'assets/guns/sfx/NOTICE.txt', 'assets/footsteps/NOTICE.txt']
  .map(file => fs.readFileSync(path.join(root, file), 'utf8').trim()).join('\n\n');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');
html = html.replace(/\.\/mark\.svg/g, svgDataUri);
html = html.replace(
  /<link rel="stylesheet" href="\.\/ui\.css(?:\?v=\d+)?">/,
  () => `<style>${css}</style>`
);
html = html.replace(
  /<script type="module" src="\.\/main\.js(?:\?v=\d+)?"><\/script>/,
  () => `<script>window.__DECKFIRE_OFFLINE__=true;</script><script>${bundleJs}</script>`
);
html = html.replace(
  /<\/body><\/html>\s*$/,
  () => `<script type="text/plain" id="third-party-notices">\n${notices}\n</script></body></html>`
);

// Match the repository's LF blob so the downloadable HTML has the same checksum.
html = html.replace(/\r\n/g, '\n');
const [option, destination] = process.argv.slice(2);
if (process.argv.length > 2 && (option !== '--output' || !destination || process.argv.length !== 4)) {
  throw new Error('Usage: node tools/build-offline.mjs [--output new-file.html]');
}
const outPath = destination ? path.resolve(destination) : path.join(root, 'transport-ship.html');
fs.writeFileSync(outPath, html, {encoding:'utf8', flag:destination ? 'wx' : 'w'});
console.log('Built', outPath, (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1), 'KB');
