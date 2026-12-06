import * as T from './three.module.js';

export function createBreachSmoke(scene) {
  const geometry = new T.SphereGeometry(1, 32, 20);
  const material = new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec3 point;
      void main(){
        point=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      uniform float time;
      void main(){
        vec3 q=point*6.;
        float billow=sin(q.x+sin(q.y*1.7-time*.8)+q.z*1.3);
        billow+=sin(q.y*1.5+sin(q.z*1.4+time*.5)+q.x);
        billow+=.45*sin(q.z*3.+q.y*2.4+time*.7);
        float shade=.34+billow*.025+point.y*.045;
        gl_FragColor=vec4(shade,shade+.025,shade+.035,1.);
        #include <colorspace_fragment>
      }`
  });
  const clouds = [];
  const offset = new T.Vector3();
  function add(point) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.copy(point);
    mesh.position.y = Math.max(1.25,point.y);
    mesh.scale.setScalar(.12);
    scene.add(mesh);
    clouds.push({mesh,age:0});
  }
  function update(dt) {
    material.uniforms.time.value += dt;
    for (let i=clouds.length-1;i>=0;i--) {
      const cloud = clouds[i];
      cloud.age += dt;
      const radius = 3.25 * Math.min(1,cloud.age/.45,(12-cloud.age)/.65);
      if (radius > 0) cloud.mesh.scale.setScalar(radius);
      else {
        cloud.mesh.removeFromParent();
        clouds.splice(i,1);
      }
    }
  }
  function blocks(origin, direction, distance) {
    return clouds.some(({mesh}) => {
      offset.subVectors(mesh.position,origin);
      const t = T.MathUtils.clamp(offset.dot(direction),0,distance);
      return offset.addScaledVector(direction,-t).lengthSq() < mesh.scale.x ** 2;
    });
  }
  function clear() {
    for (const {mesh} of clouds) mesh.removeFromParent();
    clouds.length = 0;
  }
  function dispose() {
    clear();
    material.dispose();
    geometry.dispose();
  }
  return {add,update,blocks,clear,dispose};
}
