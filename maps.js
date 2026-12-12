import {buildWorld} from './world.js?v=26';
import {buildPyramidWorld} from './pyramid-world.js?v=5';
import {buildBreachWorld} from './breach-world.js';
import {buildAlleyWorld} from './alley-world.js?v=2';
import {buildThunderVillaWorld} from './thunder-villa-world.js?v=2';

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
  }
};

export const mapOrder=['ship','pyramid','alley','villa'];
