import {buildWorld} from './world.js?v=26';
import {buildPyramidWorld} from './pyramid-world.js?v=5';
import {buildBreachWorld} from './breach-world.js';
import {buildAlleyWorld} from './alley-world.js?v=3';
import {buildThunderVillaWorld} from './thunder-villa-world.js?v=3';
import {buildCoconutWorld} from './coconut-world.js?v=2';
import {buildDesertTdWorld} from './desert-td-world.js?v=2';
import {buildShootHouseWorld} from './shoot-house-world.js?v=2';
import {buildNuketownWorld} from './nuketown-world.js?v=2';

export const maps={
  ship:{
    id:'ship',
    name:'运输船',
    eng:'TRANSPORT SHIP',
    intro:'选择阵营与装备，从中央货柜区或舷侧管道登上对方甲板。',
    mapTitle:'甲板平面图',
    radarLabel:'甲板雷达',
    legend:['保卫者舱室','潜伏者舱室','管道出口方向'],
    readyText:'甲板就绪',
    build:buildWorld
  },
  breach:{
    id:'breach',
    name:'中转站',
    eng:'TRANSFER YARD',
    intro:'工业港务三线竞技场：蓝/红双翼通道直插 A 点，中路横廊串联回防。单命 3v3 / 5v5 爆破，半场攻防互换，支持全武器与战术烟雾。',
    mapTitle:'中转站平面图',
    radarLabel:'中转站雷达',
    legend:['防守出生区','进攻出生区','A 包点'],
    readyText:'中转站就绪',
    build:buildBreachWorld
  },
  pyramid:{
    id:'pyramid',
    name:'新金字塔',
    eng:'NEW PYRAMID',
    intro:'经典 CF 风格纯石质神殿对称竞技场：封闭三门墓室、中路对狙石缝、双向地面侧道与跳箱身法高台。',
    mapTitle:'神殿平面图',
    radarLabel:'战术雷达',
    legend:['保卫者墓室','潜伏者墓室','侧翼通道方向'],
    readyText:'神殿就绪',
    build:buildPyramidWorld
  },
  alley:{
    id:'alley',
    name:'巷战',
    eng:'STREET COMBAT',
    intro:'经典老城街区团队竞技：2×2 灰泥民宅围合 1道木门短巷、2道桥下中路与 3道开阔长巷，东西横向中桥快速换线，支持 3v3 至 8v8 快节奏激战。',
    mapTitle:'巷战平面图',
    radarLabel:'街区雷达',
    legend:['保卫者庭院','潜伏者庭院','横向中桥方向'],
    readyText:'街区就绪',
    build:buildAlleyWorld
  },
  villa:{
    id:'villa',
    name:'雷霆山庄',
    eng:'THUNDER VILLA',
    intro:'经典端游双院双层庄园团队竞技：南北砂土院场与越野车掩体、东西二层主楼木楼梯与对射窗、中央长跨屋顶斜板与下层穿行通道，支持 3v3 至 8v8 上下立体对抗。',
    mapTitle:'山庄平面图',
    radarLabel:'山庄雷达',
    legend:['保卫者院场','潜伏者院场','斜板登顶路线'],
    readyText:'山庄就绪',
    build:buildThunderVillaWorld
  },
  coconut:{id:'coconut',name:'椰岛之巅',eng:'COCONUT ISLAND',intro:'热带海岛经典团竞：双层中央洋房、八角凉亭、可通行侧房与南北出生院落，支持 3v3 至 8v8 快节奏对枪。',mapTitle:'椰岛平面图',radarLabel:'椰岛雷达',legend:['保卫者院落','潜伏者院落','侧翼通道方向'],supportedModes:['tdm'],build:buildCoconutWorld,readyText:'椰岛就绪'},
  'desert-td':{id:'desert-td',name:'沙漠1-TD',eng:'DESERT 1-TD',intro:'经典沙漠团竞三线布局：主道边桥高架、八角中央大厅、副道与外弧密道，支持 3v3 至 8v8 团队竞技。',mapTitle:'沙漠1-TD 平面图',radarLabel:'沙漠雷达',legend:['保卫者出生','潜伏者出生','主副道与密道'],supportedModes:['tdm'],build:buildDesertTdWorld,readyText:'沙漠就绪'},
  'shoot-house':{id:'shoot-house',name:'训练场',eng:'SHOOT HOUSE',intro:'沙漠战术靶场经典三线：北线集装箱巷、中路办公楼下穿与二层架点、南线废车场与直升机残骸，支持 3v3 至 8v8 团队竞技。',mapTitle:'训练场平面图',radarLabel:'训练场雷达',legend:['Alpha 出生区','Bravo 出生区','北货柜 / 南废车侧翼'],supportedModes:['tdm'],build:buildShootHouseWorld,readyText:'训练场就绪'},
  nuketown:{id:'nuketown',name:'核弹小镇',eng:'NUKETOWN',intro:'复古 1950s 内华达测试小镇：绿黄双层住宅、错位车库、中央校车与货车回车岛，支持 3v3 至 8v8 近距离激战。',mapTitle:'小镇平面图',radarLabel:'小镇雷达',legend:['黄屋后院','绿屋后院','车库穿行路线'],supportedModes:['tdm'],build:buildNuketownWorld,readyText:'小镇就绪'}
};
export const mapOrder=['ship','pyramid','alley','villa','coconut','desert-td','shoot-house','nuketown'];
export function mapIdsForMode(mode){return mode==='breach'?['breach']:mapOrder.filter(id=>!maps[id].supportedModes||maps[id].supportedModes.includes(mode));}
export function normalizeMapId(id,mode){const available=mapIdsForMode(mode);return available.includes(id)?id:available[0];}
