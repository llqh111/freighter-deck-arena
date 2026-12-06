import * as T from './three.module.js';

export function createBreachSmoke(scene) {
  const coreGeo = new T.SphereGeometry(1, 24, 16);
  const puffGeo = new T.SphereGeometry(.62, 18, 12);

  // Volumetric-feeling swirling tactical smoke shader with soft Fresnel rim and fade-out alpha
  const makeMat = (transparent) => new T.ShaderMaterial({
    transparent,
    depthWrite: !transparent,
    uniforms: {
      time: {value: 0},
      alpha: {value: 1}
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float time;
      void main() {
        vec3 p = position;
        float disp = sin(p.x * 4.5 + time * 1.1) * cos(p.y * 4.2 - time * .8) * sin(p.z * 4.5 + time * .9);
        p += normal * (disp * .065);
        vPos = p;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float time;
      uniform float alpha;
      void main() {
        vec3 q = vPos * 5.2;
        float b = sin(q.x + sin(q.y * 1.6 - time * .9) + q.z * 1.25);
        b += sin(q.y * 1.45 + sin(q.z * 1.35 + time * .6) + q.x);
        b += .48 * sin(q.z * 3.1 + q.y * 2.5 + time * .8);
        float topLight = clamp(vPos.y * .5 + .5, 0.0, 1.0);
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        float shade = mix(.42, .68, topLight) + b * .038;
        vec3 col = vec3(shade * .94, shade * .98, shade * 1.02);
        float rimAlpha = ${transparent ? 'smoothstep(.08, .72, ndotv) * .82' : '1.0'};
        gl_FragColor = vec4(col, rimAlpha * alpha);
        #include <colorspace_fragment>
      }`
  });

  const puffOffsets = [
    [.44, .18, .28], [-.46, .12, .24], [.22, .26, -.46],
    [-.28, -.08, -.42], [.06, .48, .08], [.42, -.14, -.24], [-.40, .32, -.16]
  ];
  const clouds = [];
  const offset = new T.Vector3();

  function add(point) {
    const group = new T.Group();
    const coreMat = makeMat(false);
    const puffMat = makeMat(true);
    const core = new T.Mesh(coreGeo, coreMat);
    core.scale.setScalar(.86);
    group.add(core);
    for (let i = 0; i < puffOffsets.length; i++) {
      const [ox, oy, oz] = puffOffsets[i];
      const puff = new T.Mesh(puffGeo, puffMat);
      puff.position.set(ox, oy, oz);
      puff.scale.setScalar(.85 + (i % 3) * .12);
      group.add(puff);
    }
    group.position.copy(point);
    group.position.y = Math.max(1.32, point.y + .75);
    group.scale.setScalar(.15);
    scene.add(group);
    clouds.push({group, coreMat, puffMat, age: 0, radius: .15, duration: 13.5, spin: (Math.random() < .5 ? -1 : 1) * .18});
  }

  function update(dt) {
    for (let i = clouds.length - 1; i >= 0; i--) {
      const cloud = clouds[i];
      cloud.age += dt;
      const remain = cloud.duration - cloud.age;
      if (remain <= 0) {
        cloud.group.removeFromParent();
        cloud.coreMat.dispose();
        cloud.puffMat.dispose();
        clouds.splice(i, 1);
        continue;
      }
      const grow = 1 - Math.pow(1 - Math.min(1, cloud.age / .52), 3);
      const shrink = Math.min(1, remain / 1.35);
      const radius = 3.35 * grow * (.72 + .28 * shrink);
      cloud.radius = radius * (shrink < .35 ? shrink / .35 : 1);
      cloud.group.scale.setScalar(Math.max(.08, radius));
      cloud.group.rotation.y += dt * cloud.spin;
      cloud.coreMat.uniforms.time.value += dt;
      cloud.puffMat.uniforms.time.value += dt;
      cloud.coreMat.uniforms.alpha.value = shrink;
      cloud.puffMat.uniforms.alpha.value = shrink;
      cloud.coreMat.transparent = shrink < .98;
      cloud.coreMat.depthWrite = shrink >= .98;
    }
  }

  function blocks(origin, direction, distance) {
    return clouds.some(({group, radius}) => {
      if (radius < .9) return false;
      offset.subVectors(group.position, origin);
      const t = T.MathUtils.clamp(offset.dot(direction), 0, distance);
      return offset.addScaledVector(direction, -t).lengthSq() < (radius * .92) ** 2;
    });
  }

  function activeClouds() {
    return clouds.filter(c => c.radius >= .9).map(c => ({x: c.group.position.x, z: c.group.position.z, r: c.radius}));
  }

  function clear() {
    for (const c of clouds) {
      c.group.removeFromParent();
      c.coreMat.dispose();
      c.puffMat.dispose();
    }
    clouds.length = 0;
  }

  function dispose() {
    clear();
    coreGeo.dispose();
    puffGeo.dispose();
  }

  return {add, update, blocks, activeClouds, clear, dispose};
}
