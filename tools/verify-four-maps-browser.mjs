import {spawn} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {fileURLToPath,pathToFileURL} from 'node:url'; 
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'), args=process.argv.slice(2);
const opt=(k,d)=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
const maps=opt('maps','ship,coconut,desert-td,shoot-house,nuketown').split(','), sizes=opt('sizes','3,4,6,8').split(',').map(Number);
const endpoints=opt('endpoints','http,file').split(','), file=path.resolve(opt('html',path.join(root,'transport-ship.html')));const viewport=opt('view','1440x900,960x720').split(',');
const perf=args.includes('--perf'),out=path.resolve(opt('out',path.join(root,'..','logs','browser-qa-'+Date.now()))); fs.mkdirSync(out,{recursive:true});
const chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';const profile=path.join(out,'chrome-profile');fs.mkdirSync(profile,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const check=(cond,s)=>{if(!cond)throw Error(s);};
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{try{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name==='/')name='/index.html';const fp=path.resolve(root,'.'+name);if(fp!==root&&!fp.startsWith(root+path.sep)){res.writeHead(403).end();return;}const st=fs.statSync(fp);if(!st.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(fp)]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-store'});fs.createReadStream(fp).pipe(res);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const urlBase='http://127.0.0.1:'+server.address().port+'/'; 
const proc=spawn(chrome,['--headless=new','--enable-gpu','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--window-size=1440,900','about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;const failures=[],result=[];try{let port;for(let i=0;i<80;i++){await sleep(250);try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0]);if(port)break;}catch{}}
check(port,'Chrome did not start DevTools');const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();const page=pages.find(p=>p.type==='page');check(page,'no browser page');
ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
let seq=0,activeEndpoint=null;const pending=new Map(),events=[],offlineExternal=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else if(m.method==='Network.requestWillBeSent'&&activeEndpoint==='file'&&/^https?:/.test(m.params.request.url)){offlineExternal.push(m.params.request.url);}else if(m.method==='Runtime.exceptionThrown'||m.method==='Network.loadingFailed'||m.method==='Log.entryAdded')events.push(m);};
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timeout'));},45000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
const wait=async(expression,ms=40000)=>{const end=Date.now()+ms;let last;while(Date.now()<end){try{last=await ev(expression);if(last)return last;}catch(e){last=String(e);}await sleep(350);}throw Error('wait timeout '+expression+' last='+last);};
const click=async sel=>{const position=await ev('(()=>{const x=document.querySelector('+JSON.stringify(sel)+');if(!x||x.disabled||x.hidden)return null;x.scrollIntoView({block:"center",inline:"center"});const r=x.getBoundingClientRect();return r.width>0&&r.height>0?{x:r.left+r.width/2,y:r.top+r.height/2}:null})()');check(position,'no visible '+sel);await send('Input.dispatchMouseEvent',{type:'mouseMoved',...position});await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...position});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...position});};
const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
await Promise.all(['Page','Runtime','Log','Network'].map(x=>send(x+'.enable')));await send('Network.setCacheDisabled',{cacheDisabled:true});
for(const endpoint of endpoints)for(const view of viewport){activeEndpoint=endpoint;const [width,height]=view.split('x').map(Number);await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});const url=endpoint==='http'?urlBase+'?inspect=1&map=ship&mode=tdm':pathToFileURL(file).href;
await send('Network.emulateNetworkConditions',{offline:endpoint==='file',latency:0,downloadThroughput:-1,uploadThroughput:-1});await send('Page.navigate',{url});await wait('document.readyState==="complete"&&!!document.querySelector("#deploy")&&!document.querySelector("#deploy").disabled',60000);
const modeSel='[data-pref=mode][data-value=tdm]';const mapBtn=id=>'#mapPick [data-pref=map][data-value="'+id+'"]';
async function menu(){const m=await ev('document.body.dataset.mode');if(m==='menu')return;if(m==='playing'){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await wait('!!document.querySelector("#leave")',3500);}if(await ev('document.body.dataset.mode!=="menu"&&!!document.querySelector("#leave")'))await click('#leave');await wait('document.body.dataset.mode==="menu"');}
// Use real mode dialog and verify all 8 maps are available in all 8 non-breach modes and hidden in breach.
await menu();
const newIds=['coconut','desert-td','shoot-house','nuketown'];
if(await ev('!!document.querySelector("#mapPick [data-value=coconut]")')){
 const selectMode=async mode=>{await click('#modePick');await wait('!!document.querySelector("[data-pref=mode][data-value='+mode+']")');await click('[data-pref=mode][data-value="'+mode+'"]');await sleep(120);};
 await selectMode('tdm');await click(mapBtn('coconut'));
 for(const mode of ['headshot','sniper','knife','pistol','duel','ffa','gunGame']){
  await selectMode(mode);
  const actual=await ev('Array.from(document.querySelectorAll("#mapPick [data-pref=map]")).filter(b=>'+JSON.stringify(newIds)+'.includes(b.dataset.value)).map(b=>({id:b.dataset.value,disabled:b.disabled,hidden:b.hidden,visible:!!b.getClientRects().length}))');
  check(actual.length===4&&actual.every(b=>!b.disabled&&!b.hidden&&b.visible),'new maps missing in '+mode+' '+JSON.stringify(actual));
 }
 await selectMode('breach');
 const breachHidden=await ev('document.querySelector("#mapPick")?.hidden===true');
 check(breachHidden,'#mapPick should be hidden in breach mode');
 await selectMode('tdm');
 const visible=await ev('Array.from(document.querySelectorAll("#mapPick [data-pref=map]")).filter(b=>'+JSON.stringify(newIds)+'.includes(b.dataset.value)).every(b=>!b.hidden&&!b.disabled&&!!b.getClientRects().length)');check(visible,'TDM map availability not restored');
 const rects=await ev('Array.from(document.querySelectorAll("#mapPick [data-pref=map]")).map(b=>{const r=b.getBoundingClientRect();return {id:b.dataset.value,visible:!!b.getClientRects().length,w:r.width,h:r.height,left:r.left,top:r.top,right:r.right,bottom:r.bottom,vw:innerWidth,vh:innerHeight}})');
 check(rects.length===8&&rects.every(r=>r.visible&&r.w>0&&r.h>0&&r.left>=0&&r.top>=0&&r.right<=r.vw+1&&r.bottom<=r.vh+1),'map buttons clipped '+JSON.stringify(rects));
 console.log(JSON.stringify({status:'PASS',endpoint,view,modeFilter:'all 8 non-breach modes enabled, breach isolated'}));
}
for(const id of maps){try{await menu();await click(mapBtn(id));await wait('document.querySelector('+JSON.stringify(mapBtn(id))+')?.getAttribute("aria-pressed")==="true"');
const layout=await ev('({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight,mapTitle:document.querySelector("#mapTitle")?.textContent})');check(layout.w<=layout.vw+2&&layout.h<=layout.vh+2,'document overflow '+JSON.stringify(layout));
await shot(endpoint+'-'+view+'-'+id+'-lobby');
if(endpoint==='http'&&args.includes('--overhead')){
 await ev('(()=>{const z=__ARENA_INSPECT__,b=z.getWorld().bounds,span=Math.max(b.maxX-b.minX,b.maxZ-b.minZ);z.setMenuCam([0,span*1.45,0.08],[0,0,0]);window.__qaHide=[...document.querySelectorAll("#menu,#mast,#foot,.map-preview,.shade")].map(e=>[e,e.style.display]);for(const [e] of __qaHide)e.style.display="none";return true})()');await sleep(400);await shot(endpoint+'-'+view+'-'+id+'-overhead');
 await ev('(()=>{for(const [e,display] of __qaHide)e.style.display=display;delete window.__qaHide;__ARENA_INSPECT__.setMenuCam(null,null);return true})()');await sleep(120);
}
for(const size of sizes){await click('#battleSetup');await wait('!!document.querySelector("#setupDone")'); await click('[data-pref=size][data-value="'+size+'"]');await click('#setupDone');await wait('document.querySelector("#statSize").innerText.includes("'+size+'")');await click('#deploy');await wait('document.body.dataset.mode==="playing"&&document.querySelector("#hud")&&!document.querySelector("#hud").hidden',15000);await sleep(1000);
const info=endpoint==='http'?await ev('(()=>{const z=__ARENA_INSPECT__,m=z.getMatch(),g=z.getRenderer().getContext(),e=g.getExtension("WEBGL_debug_renderer_info");return {map:z.getWorld().id,mode:m.state.mode,phase:m.state.phase,actors:m.state.actors.length,renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)}})()'):await ev('({phase:document.body.dataset.mode,clock:document.querySelector("#clock").textContent,size:document.querySelector("#statSize").textContent})');
if(endpoint==='http')check(info.map===id&&info.mode==='tdm'&&info.phase==='playing'&&info.actors===2*size-1, 'wrong state '+JSON.stringify(info));else {
 check(info.phase==='playing','offline start failed');
 const local=await ev('({map:JSON.parse(localStorage.getItem("df-lobby")||"{}").map,mode:JSON.parse(localStorage.getItem("df-lobby")||"{}").mode,radar:document.querySelector("#radarBox span").textContent,selected:document.querySelector("#mapPick [aria-pressed=true]")?.dataset.value,offline:globalThis.__DECKFIRE_OFFLINE__===true||location.protocol==="file:"})');
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await wait('document.querySelector("#roster")&&!document.querySelector("#roster").hidden');
 const counts=await ev('Array.from(document.querySelectorAll("#roster .teamTables table")).map(t=>t.querySelectorAll("tbody tr").length)');
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
 check(local.map===id&&local.mode==='tdm'&&local.selected===id&&local.offline&&counts.length===2&&counts.every(n=>n===size),'offline map/roster mismatch '+JSON.stringify({local,counts}));Object.assign(info,{local,counts});
}
let timing=null;if(perf&&endpoint==='http'&&size===8){await sleep(2000);timing=await ev('new Promise(r=>{let a=[],start=performance.now(),prev=start;function f(t){a.push(t-prev);prev=t;if(t-start<10000)requestAnimationFrame(f);else{a.shift();a.sort((x,y)=>x-y);r({n:a.length,median:a[Math.floor(.5*a.length)],p95:a[Math.floor(.95*a.length)]})}}requestAnimationFrame(f)})');}
if(size===sizes.at(-1))await shot(endpoint+'-'+view+'-'+id+'-play');
const row={status:'PASS',endpoint,view,id,size,layout,info,timing};result.push(row);console.log(JSON.stringify(row));await menu();
}
}catch(e){const f={status:'FAIL',endpoint,view,id,error:String(e)};failures.push(f);console.error(JSON.stringify(f));try{await shot(endpoint+'-'+view+'-'+id+'-FAIL');await send('Page.navigate',{url});await wait('!!document.querySelector("#deploy")&&!document.querySelector("#deploy").disabled',40000);}catch{}}
}
}
const uncaught=events.filter(x=>x.method==='Runtime.exceptionThrown');fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results:result,failures,uncaught,events,offlineExternal},null,2));
console.log(JSON.stringify({passed:result.length,failed:failures.length,uncaught:uncaught.length,offlineExternal:offlineExternal.length,expected:maps.length*sizes.length*endpoints.length*viewport.length,out}));if(failures.length||uncaught.length||offlineExternal.length||result.length!==maps.length*sizes.length*endpoints.length*viewport.length)process.exitCode=1;
}catch(e){console.error(String(e));process.exitCode=1;}finally{ws?.close();proc.kill();server.close();}

