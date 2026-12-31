const inviteCode=new URLSearchParams(location.search).get('room');
export const invited=/^[a-f0-9]{16}$/.test(inviteCode??'');
const teamNames=['保卫者','潜伏者'];
const mapNames={ship:'运输船',pyramid:'新金字塔',alley:'巷战',villa:'雷霆山庄',coconut:'椰岛之巅','desert-td':'沙漠1-TD','shoot-house':'训练场',nuketown:'核弹小镇'};
const tdmOnlyMaps=new Set(['coconut','desert-td','shoot-house','nuketown']);
const modeNames={tdm:'团队竞技',headshot:'爆头模式',sniper:'狙击对决',knife:'刀战',duel:'单挑'};
const diffNames={easy:'简单',normal:'普通',hard:'困难',hell:'地狱',pro:'魔王'};

function choiceButtons(legend,attr,options,current){
  return '<fieldset class="choice"><legend>'+legend+'</legend>'+
    options.map(([val,label])=>'<button type="button" data-'+attr+'="'+val+'" aria-pressed="'+(String(current)===String(val))+'">'+label+'</button>').join('')+
    '</fieldset>';
}

export function createDuelRoom({show,panel,notify,prefs,onPacket,onDisconnect,onPlayOffline}){
  let socket,room,config,selectedAddress,generation=0;
  const send=message=>{
    if(socket?.readyState!==WebSocket.OPEN||socket.bufferedAmount>32768)return false;
    socket.send(JSON.stringify(message));return true;
  };
  function inviteLink(address,code){
    const url=new URL('/',location.href);
    url.hostname=address;
    url.searchParams.set('room',code);
    return url.href;
  }
  function displayRoom(data){
    const you=data.players.find(player=>player.id===data.you);
    const host=data.host===data.you;
    const cfg=data.config||{map:'ship',mode:'tdm',goal:20,bots:[0,0],diff:'normal'};
    const blueH=data.players.filter(p=>p.team===0).length;
    const redH=data.players.filter(p=>p.team===1).length;
    const blueT=blueH+cfg.bots[0], redT=redH+cfg.bots[1];
    const canStart=data.players.length>=1&&data.players.every(p=>p.ready)&&blueT>=1&&redT>=1;
    const availMaps=cfg.mode==='tdm'
      ? [['ship','运输船'],['pyramid','新金字塔'],['alley','巷战'],['villa','雷霆山庄'],['coconut','椰岛之巅'],['desert-td','沙漠1-TD'],['shoot-house','训练场'],['nuketown','核弹小镇']]
      : [['ship','运输船'],['pyramid','新金字塔'],['alley','巷战'],['villa','雷霆山庄']];
    const presetHtml=host
      ? '<fieldset class="choice"><legend>快捷阵容</legend>'+
        '<button type="button" data-preset="1v1">1v1 纯真人</button>'+
        '<button type="button" data-preset="2v2">2v2 纯真人</button>'+
        '<button type="button" data-preset="2v2ai">2v2 补AI</button>'+
        '<button type="button" data-preset="3v3ai">3v3 补AI</button>'+
        '<button type="button" data-preset="coop">真人合作打AI</button></fieldset>'+
        choiceButtons('地图','cfg-map',availMaps,cfg.map)+
        choiceButtons('模式','cfg-mode',[['tdm','团队竞技'],['headshot','爆头模式'],['sniper','狙击对决'],['knife','刀战']],cfg.mode)+
        choiceButtons('目标击杀','cfg-goal',[[10,'10'],[20,'20'],[30,'30'],[50,'50']],cfg.goal)+
        choiceButtons('保卫者 AI 数量','cfg-bot0',[0,1,2,3,4,5].map(n=>[n,n+' AI']),cfg.bots[0])+
        choiceButtons('潜伏者 AI 数量','cfg-bot1',[0,1,2,3,4,5].map(n=>[n,n+' AI']),cfg.bots[1])+
        choiceButtons('AI 难度','cfg-diff',[['easy','简单'],['normal','普通'],['hard','困难'],['hell','地狱'],...((cfg.diff==='pro'||(()=>{try{return localStorage.getItem('df-pro-unlocked')==='1';}catch{return false;}})())?[['pro','魔王']]:[])],cfg.diff)
      : '<p class="panelNote">对局配置：'+(mapNames[cfg.map]||cfg.map)+' · '+(modeNames[cfg.mode]||cfg.mode)+' · 目标 '+cfg.goal+' 杀 · AI 难度 '+(diffNames[cfg.diff]||cfg.diff)+'</p>';
    show('duelRoom','MULTIPLAYER','局域网好友房（支持 2v2 / 自定义 AI）',
      '<p class="panelNote" id="duelStatus" role="status"></p>'+
      '<div class="row"><strong>保卫者 '+blueT+' 人</strong><span>'+blueH+' 真人 + '+cfg.bots[0]+' AI</span></div>'+
      '<div class="row"><strong>潜伏者 '+redT+' 人</strong><span>'+redH+' 真人 + '+cfg.bots[1]+' AI</span></div>'+
      '<div id="duelPlayers"></div>'+
      '<fieldset class="choice"><legend>选择阵营（每队最多 '+(data.playersPerTeam||4)+' 真人）</legend><button type="button" data-side="0">保卫者</button><button type="button" data-side="1">潜伏者</button></fieldset>'+
      presetHtml+
      (host?'<label for="duelAddress">邀请地址（Radmin 联机请选 26.x.x.x）</label><select id="duelAddress"></select><input id="duelInvite" aria-label="邀请链接" readonly>':'')+
      '<div class="actions">'+(host?'<button id="duelCopy" class="secondary">复制邀请链接</button>':'')+
      '<button id="duelReady" class="secondary"></button>'+(host?'<button id="duelStart" class="primary">开始对局</button>':'')+'</div>');
    const status=panel.querySelector('#duelStatus');
    status.textContent=data.notice||(canStart?'全员已准备，房主可随时开局（'+blueT+'v'+redT+' · '+cfg.goal+' 杀）':'等待所有人准备，且双方至少各 1 人（真人或 AI）');
    for(const player of data.players){
      const row=document.createElement('div');
      row.className='row';
      row.textContent=teamNames[player.team]+' · '+player.name+' · '+(player.id===data.host?'房主 · ':'')+(player.ready?'已准备':'未准备');
      panel.querySelector('#duelPlayers').append(row);
    }
    for(const button of panel.querySelectorAll('[data-side]')){
      const team=Number(button.dataset.side);
      button.setAttribute('aria-pressed',String(team===you.team));
      button.onclick=()=>send({type:'team',team});
    }
    const ready=panel.querySelector('#duelReady');
    ready.textContent=you.ready?'取消准备':'准备';
    ready.onclick=()=>send({type:'ready',ready:!you.ready,primary:prefs.primary,melee:prefs.melee});
    if(!host)return;
    const sendCfg=patch=>send({type:'config',...cfg,...patch});
    for(const b of panel.querySelectorAll('[data-cfg-map]'))b.onclick=()=>sendCfg({map:b.dataset.cfgMap});
    for(const b of panel.querySelectorAll('[data-cfg-mode]'))b.onclick=()=>{
      const nextMode=b.dataset.cfgMode;
      const nextMap=nextMode!=='tdm'&&tdmOnlyMaps.has(cfg.map)?'ship':cfg.map;
      sendCfg({mode:nextMode,map:nextMap});
    };
    for(const b of panel.querySelectorAll('[data-cfg-goal]'))b.onclick=()=>sendCfg({goal:Number(b.dataset.cfgGoal)});
    for(const b of panel.querySelectorAll('[data-cfg-bot0]'))b.onclick=()=>sendCfg({bots:[Number(b.dataset.cfgBot0),cfg.bots[1]]});
    for(const b of panel.querySelectorAll('[data-cfg-bot1]'))b.onclick=()=>sendCfg({bots:[cfg.bots[0],Number(b.dataset.cfgBot1)]});
    for(const b of panel.querySelectorAll('[data-cfg-diff]'))b.onclick=()=>sendCfg({diff:b.dataset.cfgDiff});
    for(const b of panel.querySelectorAll('[data-preset]'))b.onclick=()=>{
      const p=b.dataset.preset;
      if(p==='1v1')sendCfg({bots:[0,0],goal:10});
      else if(p==='2v2')sendCfg({bots:[0,0],goal:20});
      else if(p==='2v2ai')sendCfg({bots:[Math.max(0,2-blueH),Math.max(0,2-redH)],goal:20});
      else if(p==='3v3ai')sendCfg({bots:[Math.max(0,3-blueH),Math.max(0,3-redH)],goal:30});
      else if(p==='coop')sendCfg({bots:[0,Math.max(2,blueH+1)],goal:30});
    };
    const start=panel.querySelector('#duelStart');
    start.disabled=!canStart;
    start.onclick=()=>send({type:'start'});
    const addresses=new Map([[location.hostname,'当前地址'],...config.addresses.map(({address,name})=>[address,name])]);
    const select=panel.querySelector('#duelAddress'),link=panel.querySelector('#duelInvite');
    for(const [address,name] of addresses){
      const option=document.createElement('option');
      option.value=address;
      option.textContent=name+' · '+address;
      select.append(option);
    }
    const isLocal=location.hostname==='localhost'||location.hostname==='127.0.0.1';
    const radmin=config.addresses.find(({name,address})=>/radmin/i.test(name)||address.startsWith('26.'));
    select.value=selectedAddress??(isLocal&&radmin?radmin.address:isLocal&&config.addresses.length?config.addresses[0].address:location.hostname);
    select.onchange=()=>{selectedAddress=select.value;link.value=inviteLink(selectedAddress,data.code);};
    select.onchange();
    link.onclick=()=>link.select();
    panel.querySelector('#duelCopy').onclick=async()=>{
      link.select();
      try{
        if(navigator.clipboard)await navigator.clipboard.writeText(link.value);
        else if(!document.execCommand('copy'))throw Error();
        status.textContent='邀请链接已复制。';
      }catch{status.textContent='链接已选中，按 Ctrl+C 复制。';}
    };
  }
  async function open(join=false){
    const id=++generation;
    show('duelRoom','MULTIPLAYER','局域网好友房','<p class="panelNote" role="status">正在检查局域网好友房服务…</p>');
    try{
      if(location.protocol!=='http:'&&location.protocol!=='https:')throw Error();
      const response=await fetch('./duel-server.json',{cache:'no-store'});
      if(!response.ok)throw Error();
      config=await response.json();
      if(config.game!=='deckfire-duel')throw Error();
    }catch{
      if(id===generation){
        show('duelRoom','MULTIPLAYER','局域网好友房暂不可用',
          '<p class="panelNote">当前为静态网页或未启动本地联机服务。如需与同局域网好友联机，请在项目目录运行 <code>npm.cmd ci</code> 再运行 <code>npm.cmd start</code>；也可直接点击下方先打人机。</p>'+
          '<div class="actions"><button id="duelFallbackBot" class="primary" type="button">先打人机</button></div>');
        const btn=panel.querySelector('#duelFallbackBot');
        if(btn)btn.onclick=()=>onPlayOffline?.();
      }
      return;
    }
    if(id!==generation)return;
    show('duelRoom','MULTIPLAYER',join?'加入好友房':'创建好友房',
      '<form id="duelJoin"><label for="duelName">昵称</label> <input id="duelName" name="name" required maxlength="16">'+
      '<p id="duelStatus" class="panelNote" role="status"></p><div class="actions"><button class="primary" type="submit">'+(join?'加入房间':'创建房间')+'</button></div></form>');
    const form=panel.querySelector('#duelJoin'),input=panel.querySelector('#duelName');
    input.value=join?'好友':'房主';
    form.onsubmit=event=>{
      event.preventDefault();
      const status=panel.querySelector('#duelStatus'),button=form.querySelector('button');
      const name=input.value.trim();
      if(!name){status.textContent='请输入昵称。';return;}
      button.disabled=true;
      const message={type:join?'join':'create',code:inviteCode,name};
      if(send(message)){button.disabled=false;return;}
      const url=new URL('/duel',location.href);
      url.protocol=location.protocol==='https:'?'wss:':'ws:';
      const connection=new WebSocket(url);
      socket=connection;
      connection.addEventListener('open',()=>{if(socket===connection)send(message);});
      connection.addEventListener('message',event=>{
        if(socket!==connection)return;
        const packet=JSON.parse(event.data);
        if(packet.type==='error'){
          button.disabled=false;
          const status=panel.querySelector('#duelStatus');
          if(status)status.textContent=packet.message;else notify(packet.message);
        }else if(packet.type==='room'){
          room=packet;onDisconnect();displayRoom(room);
        }else onPacket(packet);
      });
      connection.addEventListener('close',()=>{
        if(socket!==connection)return;
        socket=null;
        if(room){room=null;onDisconnect();show('duelRoom','MULTIPLAYER','连接已断开','<p class="panelNote">请重新进入好友房。</p>');}
        else{status.textContent='无法连接好友房服务。';button.disabled=false;}
      });
    };
  }
  function leave(){
    generation++;
    const connection=socket;
    send({type:'leave'});
    socket=null;room=null;
    connection?.close();
  }
  return {open,leave,send,lobby:()=>send({type:'lobby'})};
}
