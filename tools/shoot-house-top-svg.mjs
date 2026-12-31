import {writeFileSync} from 'node:fs';
import {buildShootHouseWorld} from '../shoot-house-world.js';

const w = buildShootHouseWorld();
const {bounds, solids, spawns} = w;
const S = 14, ox = 40, oy = 48;
const bw = bounds.maxX - bounds.minX, bd = bounds.maxZ - bounds.minZ;
const width = bw * S + 80, height = bd * S + 88;
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
svg += `<rect width="100%" height="100%" fill="#efe6d4"/>`;
svg += `<text x="16" y="28" font-size="16" fill="#222">Shoot House 项目俯视（原创几何，+Z 西/Alpha，+X 北）</text>`;
svg += `<rect x="${ox}" y="${oy}" width="${bw * S}" height="${bd * S}" fill="#cbb892" stroke="#333"/>`;
for (const s of solids) {
  if (s.bottom > 3.2) continue;
  const fill = s.walkSurface ? '#d8b56a' : (s.top > 2.2 ? '#6d736c' : '#7a6a55');
  const yaw = s.yaw || 0;
  if (yaw) {
    const cx = ox + (s.x - bounds.minX) * S;
    const cy = oy + (bounds.maxZ - s.z) * S;
    // Engine +yaw turns +X toward +Z; SVG +Y is south, so the drawn angle flips.
    const deg = (-yaw * 180 / Math.PI).toFixed(2);
    svg += `<rect x="${(-s.w * S / 2).toFixed(1)}" y="${(-s.d * S / 2).toFixed(1)}" width="${(s.w * S).toFixed(1)}" height="${(s.d * S).toFixed(1)}" fill="${fill}" stroke="#2a241c" stroke-width="0.6" opacity="0.9" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${deg})"/>`;
  } else {
    const x = ox + (s.x - s.w / 2 - bounds.minX) * S;
    const y = oy + (bounds.maxZ - (s.z + s.d / 2)) * S;
    svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(s.w * S).toFixed(1)}" height="${(s.d * S).toFixed(1)}" fill="${fill}" stroke="#2a241c" stroke-width="0.6" opacity="0.9"/>`;
  }
}
spawns.forEach((list, t) => {
  for (const p of list) {
    const x = ox + (p.x - bounds.minX) * S;
    const y = oy + (bounds.maxZ - p.z) * S;
    svg += `<circle cx="${x}" cy="${y}" r="3.2" fill="${t ? '#c44536' : '#2f7ea8'}"/>`;
  }
});
svg += '</svg>';
writeFileSync(new URL('../docs/shoot-house-top.svg', import.meta.url), svg);
console.log('wrote docs/shoot-house-top.svg');
