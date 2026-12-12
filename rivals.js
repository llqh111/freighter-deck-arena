export const BOT_STYLES = {
  aggressive: {id: 'aggressive', label: '主动型', hint: '更早结束等待并主动寻敌交锋'},
  steady: {id: 'steady', label: '稳健型', hint: '更倾向稳守同一区域，避免频繁折返'},
  roamer: {id: 'roamer', label: '游走型', hint: '多路径绕行，较少重复上一条路线'},
  teamplay: {id: 'teamplay', label: '协作型', hint: '团队模式下空闲时更常靠拢队友'}
};

export const BOT_PERSONAS = [
  {botId: 'bot_01', name: '飞鱼', icon: '⚡', style: 'aggressive'},
  {botId: 'bot_02', name: '赤隼', icon: '⚡', style: 'aggressive'},
  {botId: 'bot_03', name: '天狼', icon: '⚡', style: 'aggressive'},
  {botId: 'bot_04', name: '青锋', icon: '⚡', style: 'aggressive'},
  {botId: 'bot_05', name: '灯塔', icon: '⚓', style: 'steady'},
  {botId: 'bot_06', name: '北辰', icon: '⚓', style: 'steady'},
  {botId: 'bot_07', name: '远山', icon: '⚓', style: 'steady'},
  {botId: 'bot_08', name: '信标', icon: '⚓', style: 'steady'},
  {botId: 'bot_09', name: '海鸥', icon: '⛵', style: 'roamer'},
  {botId: 'bot_10', name: '长风', icon: '⛵', style: 'roamer'},
  {botId: 'bot_11', name: '灰狐', icon: '⛵', style: 'roamer'},
  {botId: 'bot_12', name: '海燕', icon: '⛵', style: 'roamer'},
  {botId: 'bot_13', name: '船长', icon: '🧭', style: 'teamplay'},
  {botId: 'bot_14', name: '白鲸', icon: '🧭', style: 'teamplay'},
  {botId: 'bot_15', name: '银翼', icon: '🧭', style: 'teamplay'},
  {botId: 'bot_16', name: '苍鹭', icon: '🧭', style: 'teamplay'}
];

function shuffle(list, rng = Math.random) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Sample `count` unique local bot personas evenly across all 4 styles first.
 */
export function pickBotRoster(count, rng = Math.random) {
  const target = Math.max(0, Math.min(BOT_PERSONAS.length, Math.floor(count) || 0));
  const styles = shuffle(['aggressive', 'steady', 'roamer', 'teamplay'], rng);
  const buckets = Object.fromEntries(styles.map(s => [s, shuffle(BOT_PERSONAS.filter(p => p.style === s), rng)]));
  const picked = [];
  let cursor = 0;
  while (picked.length < target) {
    const style = styles[cursor % styles.length];
    const next = buckets[style].shift();
    if (next) picked.push({...next});
    cursor++;
    if (cursor > BOT_PERSONAS.length * 4) break;
  }
  return picked;
}

/**
 * Track per-match player <-> bot duel history, nemesis status, and revenge events.
 */
export function createRivalTracker(enabled = true) {
  const records = new Map();

  function ensure(bot) {
    if (!enabled || !bot?.botId) return null;
    let rec = records.get(bot.botId);
    if (!rec) {
      rec = {
        botId: bot.botId,
        name: bot.name,
        icon: bot.icon || '',
        style: bot.style || '',
        playerKills: 0,
        botKills: 0,
        consecutiveBotKills: 0,
        isNemesis: false,
        revenges: 0,
        lastInteractionAt: -1
      };
      records.set(bot.botId, rec);
    }
    return rec;
  }

  function onBotKillPlayer(bot, clock = 0) {
    const rec = ensure(bot);
    if (!rec) return null;
    rec.botKills += 1;
    rec.consecutiveBotKills += 1;
    rec.lastInteractionAt = clock;
    const becameNemesis = !rec.isNemesis && rec.consecutiveBotKills >= 2;
    if (becameNemesis) rec.isNemesis = true;
    return {
      becameNemesis,
      isNemesis: rec.isNemesis,
      record: {...rec}
    };
  }

  function onPlayerKillBot(bot, clock = 0) {
    const rec = ensure(bot);
    if (!rec) return null;
    rec.playerKills += 1;
    rec.consecutiveBotKills = 0;
    rec.lastInteractionAt = clock;
    let revenge = false;
    if (rec.isNemesis) {
      rec.isNemesis = false;
      rec.revenges += 1;
      revenge = true;
    }
    return {
      revenge,
      record: {...rec}
    };
  }

  function getRecord(botId) {
    const rec = records.get(botId);
    return rec ? {...rec} : null;
  }

  function getNemesisIds() {
    const ids = [];
    for (const rec of records.values()) {
      if (rec.isNemesis) ids.push(rec.botId);
    }
    return ids;
  }

  function getAllRecords() {
    return [...records.values()].map(r => ({...r}));
  }

  function getTotalRevenges() {
    let total = 0;
    for (const rec of records.values()) total += rec.revenges;
    return total;
  }

  function getTopRival() {
    let best = null;
    for (const rec of records.values()) {
      const total = rec.playerKills + rec.botKills;
      if (total <= 0) continue;
      if (!best) {
        best = rec;
        continue;
      }
      const bestTotal = best.playerKills + best.botKills;
      if (total > bestTotal || (total === bestTotal && rec.lastInteractionAt > best.lastInteractionAt)) {
        best = rec;
      }
    }
    return best ? {...best} : null;
  }

  return {
    enabled,
    onBotKillPlayer,
    onPlayerKillBot,
    getRecord,
    getNemesisIds,
    getAllRecords,
    getTotalRevenges,
    getTopRival
  };
}
