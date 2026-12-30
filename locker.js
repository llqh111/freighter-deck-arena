import * as T from './three.module.js';

// Render only on demand. Share the game's GPU resources, never reparent a live weapon.
export function mountPreview(canvas,renderer,view){
  const ctx=canvas.getContext('2d');
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
  const stand=new T.Group(),light=new T.DirectionalLight(0xfff6dc,1.9);
  light.position.set(1,3,4);
  scene.add(stand,light,new T.HemisphereLight(0xe6f3ff,0xa4b4c6,1.4));
  scene.environment=view.scene.environment;
  camera.position.z=5;
  const target=new T.WebGLRenderTarget(canvas.width,canvas.height,{colorSpace:T.SRGBColorSpace,samples:2});
  const pixels=ctx.createImageData(canvas.width,canvas.height);
  let request=0,frame=0;
  function draw(){
    frame=0;
    if(!stand.children.length)return;
    const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    try{
      renderer.setRenderTarget(target);
      renderer.setClearAlpha(0);
      renderer.clear();
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,canvas.width,canvas.height,new Uint8Array(pixels.data.buffer));
      ctx.putImageData(pixels,0,0);
    }finally{
      renderer.setRenderTarget(old);
      renderer.setClearAlpha(alpha);
    }
  }
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    stand.rotation.y+=e.movementX*.012;
    if(!frame)frame=requestAnimationFrame(draw);
  };
  async function show(id){
    const token=++request;
    stand.clear();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const source=await view.previewPart(id);
    if(token!==request||!source)return;
    const model=source.clone();
    // Inactive skin variants should not affect framing.
    model.traverse(node=>{node.children=node.children.filter(child=>child.visible);});
    model.visible=true;
    model.position.set(0,0,0);
    model.rotation.set(0,0,0);
    const box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3());
    if(size.z>size.x&&size.z>size.y)model.rotation.y=Math.PI/2;
    else if(size.y>size.x)model.rotation.z=Math.PI/2;
    box.setFromObject(model,true);
    model.position.sub(box.getCenter(new T.Vector3()));
    box.getSize(size);
    stand.rotation.set(.22,-.24,-.14);
    stand.scale.setScalar(1.72/Math.max(size.x,size.y*1.7,size.z));
    stand.add(model);
    camera.top=canvas.height/canvas.width;
    camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    draw();
  }
  return {show,dispose(){request++;cancelAnimationFrame(frame);target.dispose();}};
}
