const TAU = Math.PI * 2;
const ring = (t, hz, decay) => t < 0 ? 0 : Math.sin(TAU * hz * t) * Math.exp(-decay * t);
const sweep = (t, hz, bend, speed) => Math.sin(TAU * (hz * t + bend * (1 - Math.exp(-speed * t))));

const foley = {
  gunCloth: [.32, 0, .085, .155],
  gunMagOut: [.15, 0, .042],
  gunMagIn: [.18, 0, .038],
  gunRackPull: [.14, 0, .050],
  gunRackRelease: [.16, 0, .032],
  rifleInspect: [.38, 0, .115]
};

export const rifleFinishFoley = Object.keys(foley);

export function makeRifleFinishCue(makeSample, prism, kind, multi = 1, head = false) {
  let seed = prism ? 32452843 : 15485863;
  let filtered = 0;
  function grit() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    filtered += .24 * (white - filtered);
    return white - .72 * filtered;
  }

  if (kind === 'shot') {
    return makeSample(prism ? .20 : .19, t => {
      const crack = grit() * (.56 * Math.exp(-128 * t) + .17 * Math.exp(-34 * t));
      const thump = .72 * sweep(t, prism ? 92 : 65, 2.5, 47) * Math.exp(-37 * t);
      const color = prism
        ? .27 * sweep(t, 295, 11.5, 96) * Math.exp(-62 * t) + .10 * ring(t, 1680, 84)
        : .20 * ring(t, 304, 41) + .13 * ring(t, 467, 62);
      return Math.tanh(1.45 * (crack + thump + color));
    });
  }
  if (kind === 'kill') {
    const roots = prism ? [330, 392, 494, 587, 740] : [196, 233, 277, 330, 392];
    const root = roots[multi - 1];
    return makeSample(multi === 5 ? .72 : .57, t => {
      const attack = grit() * .26 * Math.exp(-80 * t);
      const accent = head ? .19 * ring(t, root * 7, 18) : 0;
      if (prism) {
        const scan = .48 * sweep(t, root, 9, 22) * Math.exp(-24 * t);
        const lock = .33 * ring(t - .085, root * 1.5, 10) + .21 * ring(t - .13, root * 2, 14);
        return attack + accent + scan + lock + (multi >= 3 ? .20 * ring(t - .21, root * 2.5, 10) : 0);
      }
      const bell = .42 * ring(t, root, 7) + .23 * ring(t, root * 2.43, 16);
      const answer = .31 * ring(t - .12, root * .75, 8) + .16 * ring(t - .12, root * 1.76, 13);
      return attack + accent + bell + answer + (multi >= 3 ? .21 * ring(t - .24, root * 1.5, 9) : 0);
    });
  }

  const [duration, ...clicks] = foley[kind];
  const flourish = kind === 'gunCloth' || kind === 'rifleInspect';
  const startTone = prism ? 940 : 510;
  return makeSample(duration, t => {
    const noise = grit();
    let out = 0;
    for (const time of clicks) {
      const d = t - time;
      if (d < 0) continue;
      out += (flourish ? .18 : .36) * noise * Math.exp(-(flourish ? 29 : 116) * d);
      out += .23 * ring(d, startTone + time * 2000, flourish ? 13 : 46);
      out += .19 * ring(d, startTone * (prism ? 2.5 : 1.43), flourish ? 24 : 69);
    }
    return out;
  });
}
