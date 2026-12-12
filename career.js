export const CAREER_STORAGE_KEY = 'df-career-v1';
export const CAREER_VERSION = 1;
export const XP_PER_LEVEL = 300;
export const MAX_LEVEL = 30;
export const MAX_MATCH_XP = 150;
export const MAX_RECENT_MATCHES = 20;

export const RANKS = [
  {minLevel: 30, name: '中尉'},
  {minLevel: 25, name: '少尉'},
  {minLevel: 20, name: '上士'},
  {minLevel: 15, name: '中士'},
  {minLevel: 10, name: '下士'},
  {minLevel: 5, name: '上等兵'},
  {minLevel: 1, name: '列兵'}
];

export const BADGES = [
  {id: 'first_match', version: '0.9', name: '初次登舰', title: '初次登舰', desc: '完成首场有效人机对局'},
  {id: 'ship_regular', version: '0.9', name: '甲板常客', title: '甲板常客', desc: '在运输船累计有效完赛 20 局'},
  {id: 'mvp_first', version: '0.9', name: '全场焦点', title: '全场焦点', desc: '首次在团队模式取得团队 MVP'},
  {id: 'unstoppable', version: '0.9', name: '势不可挡', title: '势不可挡', desc: '单局达成单命 5 连杀'},
  {id: 'four_maps', version: '0.9', name: '四方来客', title: '四方来客', desc: '在运输船、新金字塔、巷战、雷霆山庄各赢一次'},
  {id: 'comeback', version: '0.9', name: '逆风翻盘', title: '逆风翻盘', desc: '团队竞技曾落后至少 10 分并最终获胜'},
  {id: 'hell_win', version: '0.9', name: '地狱归来', title: '地狱归来', desc: '在地狱难度取得一场有效胜利'},
  {id: 'pro_win', version: '0.9', name: '魔王克星', title: '魔王克星', desc: '在魔王难度取得一场有效胜利'},
  {id: 'ffa_first', version: '1.0', name: '独占鳌头', title: '独占鳌头', desc: '在个人竞技 FFA 取得独占第一'},
  {id: 'gungame_clear', version: '1.0', name: '一路进阶', title: '一路进阶', desc: '在武器进阶模式完成全部 6 阶'},
  {id: 'pistol_mvp', version: '1.0', name: '手枪之星', title: '手枪之星', desc: '在手枪战取得团队 MVP'},
  {id: 'revenge_first', version: '1.1', name: '扳回一局', title: '扳回一局', desc: '在有效完赛中首次完成宿敌复仇'}
];

const REGULAR_MAPS = ['ship', 'pyramid', 'alley', 'villa'];

const DAILY_POOL = {
  participation: [
    {id: 'play_2', category: '参与', title: '完成 2 局任意模式', xp: 30, target: 2, modeHint: null},
    {id: 'two_maps', category: '参与', title: '在 2 张不同地图各完赛一次', xp: 30, target: 2, modeHint: null}
  ],
  performance: [
    {id: 'kills_10', category: '个人表现', title: '当日累计 10 次有效击杀', xp: 40, target: 10, modeHint: null},
    {id: 'streak_3', category: '个人表现', title: '单局达成一次单命 3 连杀', xp: 40, target: 1, modeHint: null}
  ],
  mode: [
    {id: 'ffa_top3', category: '模式体验', title: '个人竞技 FFA 取得前三', xp: 50, target: 1, modeHint: 'ffa'},
    {id: 'gungame_t4', category: '模式体验', title: '武器进阶到达第 4 阶', xp: 50, target: 1, modeHint: 'gunGame'},
    {id: 'pistol_1', category: '模式体验', title: '手枪战完成一局', xp: 50, target: 1, modeHint: 'pistol'}
  ]
};

export function localDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayIndexFromKey(dateKey) {
  const [y, m, d] = String(dateKey || localDateKey()).split('-').map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function getDailyTasksForDate(dateKey) {
  const idx = Math.abs(dayIndexFromKey(dateKey));
  return [
    DAILY_POOL.participation[idx % DAILY_POOL.participation.length],
    DAILY_POOL.performance[(idx >> 1) % DAILY_POOL.performance.length],
    DAILY_POOL.mode[idx % DAILY_POOL.mode.length]
  ];
}

export function getRankInfo(totalXp = 0) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  const rawLevel = Math.floor(xp / XP_PER_LEVEL) + 1;
  const level = Math.min(MAX_LEVEL, rawLevel);
  const maxLevel = level >= MAX_LEVEL;
  const current = maxLevel ? XP_PER_LEVEL : xp % XP_PER_LEVEL;
  const toNext = maxLevel ? 0 : XP_PER_LEVEL - current;
  const rank = RANKS.find(r => level >= r.minLevel)?.name || RANKS[RANKS.length - 1].name;
  const progressText = maxLevel ? '已满级' : `${current} / ${XP_PER_LEVEL}，距下一级还差 ${toNext}`;
  return {
    xp,
    level,
    rank,
    maxLevel,
    current,
    needed: XP_PER_LEVEL,
    toNext,
    progressText
  };
}

export function formatRatio(numerator, denominator, digits = 2, percent = false) {
  if (!denominator) return '—';
  if (percent) return `${Math.round((numerator / denominator) * 100)}%`;
  return (numerator / denominator).toFixed(digits);
}

function emptyOverview() {
  return {
    matches: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    kills: 0,
    deaths: 0,
    headshots: 0,
    bestStreak: 0,
    mvpCount: 0
  };
}

function emptyProfile() {
  return {
    version: CAREER_VERSION,
    xp: 0,
    overview: emptyOverview(),
    byMode: {},
    byMap: {},
    byWeapon: {},
    records: {},
    badges: {},
    equippedTitle: '',
    recent: [],
    daily: {},
    settledIds: [],
    receipts: {}
  };
}

function normalizeProfile(raw) {
  const base = emptyProfile();
  if (!raw || typeof raw !== 'object') return base;
  base.xp = Math.max(0, Number(raw.xp) || 0);
  if (raw.overview && typeof raw.overview === 'object') {
    for (const k of Object.keys(base.overview)) {
      base.overview[k] = Math.max(0, Number(raw.overview[k]) || 0);
    }
  }
  base.byMode = raw.byMode && typeof raw.byMode === 'object' ? {...raw.byMode} : {};
  base.byMap = raw.byMap && typeof raw.byMap === 'object' ? {...raw.byMap} : {};
  base.byWeapon = raw.byWeapon && typeof raw.byWeapon === 'object' ? {...raw.byWeapon} : {};
  base.records = raw.records && typeof raw.records === 'object' ? {...raw.records} : {};
  base.badges = raw.badges && typeof raw.badges === 'object' ? {...raw.badges} : {};
  base.equippedTitle = typeof raw.equippedTitle === 'string' && base.badges[raw.equippedTitle] ? raw.equippedTitle : '';
  base.recent = Array.isArray(raw.recent) ? raw.recent.slice(0, MAX_RECENT_MATCHES) : [];
  base.daily = raw.daily && typeof raw.daily === 'object' ? {...raw.daily} : {};
  base.settledIds = Array.isArray(raw.settledIds) ? raw.settledIds.slice(-200) : [];
  base.receipts = raw.receipts && typeof raw.receipts === 'object' ? {...raw.receipts} : {};
  return base;
}

function safeBrowserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function computeRecordKey(summary) {
  const mode = summary.mode || 'tdm';
  const map = summary.map || 'ship';
  const diff = summary.diff || 'normal';
  const participants = Number(summary.participants) || 0;
  const goal = Number(summary.goal) || 0;
  const duration = Number(summary.duration) || 0;
  return `${mode}|${map}|${diff}|${participants}|${goal}|${duration}`;
}

export function createCareerStore(storage = safeBrowserStorage()) {
  let profile = emptyProfile();
  let storageWarning = '';
  let writeBlocked = false;

  function load() {
    if (!storage) {
      writeBlocked = true;
      storageWarning = '本次战绩暂未保存';
      return;
    }
    let rawText = null;
    try {
      rawText = storage.getItem(CAREER_STORAGE_KEY);
    } catch {
      writeBlocked = true;
      storageWarning = '本次战绩暂未保存';
      return;
    }
    if (!rawText) return;
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (parsed.version && parsed.version > CAREER_VERSION)) {
        // Preserve higher-version or unexpected data untouched; run in memory only.
        writeBlocked = true;
        storageWarning = '本次战绩暂未保存';
        return;
      }
      profile = normalizeProfile(parsed);
    } catch {
      // Preserve corrupted data untouched; run in memory only.
      writeBlocked = true;
      storageWarning = '本次战绩暂未保存';
    }
  }

  function persist() {
    if (writeBlocked || !storage) {
      storageWarning = '本次战绩暂未保存';
      return false;
    }
    const attempts = [null, 5, 0];
    for (const limit of attempts) {
      if (limit !== null && profile.recent.length > limit) {
        profile.recent = profile.recent.slice(0, limit);
      }
      try {
        storage.setItem(CAREER_STORAGE_KEY, JSON.stringify(profile));
        storageWarning = '';
        return true;
      } catch {
        // Retry with fewer recent match entries on quota error.
      }
    }
    storageWarning = '本次战绩暂未保存';
    return false;
  }

  function ensureDailyBucket(dateKey) {
    let bucket = profile.daily[dateKey];
    if (!bucket || typeof bucket !== 'object') {
      bucket = {
        matches: 0,
        maps: [],
        kills: 0,
        maxStreak: 0,
        ffaTop3: false,
        gunGameTier4: false,
        pistolDone: false,
        completed: [],
        claimedXp: 0
      };
      profile.daily[dateKey] = bucket;
    }
    if (!Array.isArray(bucket.maps)) bucket.maps = [];
    if (!Array.isArray(bucket.completed)) bucket.completed = [];
    return bucket;
  }

  function pruneOldDaily(keepDate) {
    const keys = Object.keys(profile.daily).sort();
    while (keys.length > 14) {
      const oldest = keys.shift();
      if (oldest !== keepDate) delete profile.daily[oldest];
    }
  }

  function taskProgress(task, bucket) {
    if (!bucket) return {progress: 0, target: task.target, done: false};
    let progress = 0;
    if (task.id === 'play_2') progress = Math.min(task.target, bucket.matches || 0);
    else if (task.id === 'two_maps') progress = Math.min(task.target, (bucket.maps || []).length);
    else if (task.id === 'kills_10') progress = Math.min(task.target, bucket.kills || 0);
    else if (task.id === 'streak_3') progress = Math.min(task.target, (bucket.maxStreak || 0) >= 3 ? 1 : 0);
    else if (task.id === 'ffa_top3') progress = bucket.ffaTop3 ? 1 : 0;
    else if (task.id === 'gungame_t4') progress = bucket.gunGameTier4 ? 1 : 0;
    else if (task.id === 'pistol_1') progress = bucket.pistolDone ? 1 : 0;
    const done = (bucket.completed || []).includes(task.id) || progress >= task.target;
    return {progress, target: task.target, done};
  }

  function getDailyState(dateKey = localDateKey()) {
    const tasks = getDailyTasksForDate(dateKey);
    const bucket = profile.daily[dateKey];
    return {
      date: dateKey,
      claimedXp: bucket?.claimedXp || 0,
      tasks: tasks.map(t => ({
        ...t,
        ...taskProgress(t, bucket)
      }))
    };
  }

  function checkBadgeProgress(badgeId) {
    const o = profile.overview;
    if (badgeId === 'first_match') return {current: Math.min(1, o.matches), target: 1};
    if (badgeId === 'ship_regular') return {current: Math.min(20, profile.byMap.ship?.matches || 0), target: 20};
    if (badgeId === 'mvp_first') return {current: Math.min(1, o.mvpCount), target: 1};
    if (badgeId === 'unstoppable') return {current: Math.min(5, o.bestStreak), target: 5};
    if (badgeId === 'four_maps') {
      const count = REGULAR_MAPS.filter(m => (profile.byMap[m]?.wins || 0) > 0).length;
      return {current: count, target: 4};
    }
    if (badgeId === 'comeback') return {current: profile.badges.comeback ? 1 : 0, target: 1};
    if (badgeId === 'hell_win') return {current: profile.badges.hell_win ? 1 : 0, target: 1};
    if (badgeId === 'pro_win') return {current: profile.badges.pro_win ? 1 : 0, target: 1};
    if (badgeId === 'ffa_first') return {current: profile.badges.ffa_first ? 1 : 0, target: 1};
    if (badgeId === 'gungame_clear') return {current: profile.badges.gungame_clear ? 1 : 0, target: 1};
    if (badgeId === 'pistol_mvp') return {current: profile.badges.pistol_mvp ? 1 : 0, target: 1};
    if (badgeId === 'revenge_first') return {current: profile.badges.revenge_first ? 1 : 0, target: 1};
    return {current: 0, target: 1};
  }

  function unlockBadge(badgeId, unlockedAt, newlyUnlocked) {
    if (profile.badges[badgeId]) return;
    const def = BADGES.find(b => b.id === badgeId);
    if (!def) return;
    profile.badges[badgeId] = {unlockedAt};
    if (!profile.equippedTitle) profile.equippedTitle = badgeId;
    newlyUnlocked.push(def);
  }

  function settleMatch(summary) {
    if (!summary || !summary.matchId) {
      return {counted: false, reason: 'invalid', xp: {completion: 0, win: 0, kills: 0, bonus: 0, matchTotal: 0, dailyTotal: 0, total: 0}, newBadges: [], newRecords: [], dailyCompleted: [], rankInfo: getRankInfo(profile.xp), storageWarning};
    }
    if (profile.settledIds.includes(summary.matchId)) {
      const cached = profile.receipts[summary.matchId];
      return cached ? {...cached, alreadySettled: true, storageWarning} : {
        alreadySettled: true,
        counted: false,
        reason: 'duplicate',
        xp: {completion: 0, win: 0, kills: 0, bonus: 0, matchTotal: 0, dailyTotal: 0, total: 0},
        newBadges: [],
        newRecords: [],
        dailyCompleted: [],
        rankInfo: getRankInfo(profile.xp),
        storageWarning
      };
    }

    const baseEmpty = {
      alreadySettled: false,
      counted: false,
      xp: {completion: 0, win: 0, kills: 0, bonus: 0, matchTotal: 0, dailyTotal: 0, total: 0},
      newBadges: [],
      newRecords: [],
      dailyCompleted: [],
      rankBefore: getRankInfo(profile.xp),
      rankAfter: getRankInfo(profile.xp),
      rankUp: false,
      levelUp: false,
      storageWarning
    };

    if (summary.online) return {...baseEmpty, reason: 'online'};
    if (summary.debug) return {...baseEmpty, reason: 'debug'};
    if (summary.endReason === 'aborted') return {...baseEmpty, reason: 'aborted'};
    if (!summary.participated) return {...baseEmpty, reason: 'unparticipated'};

    const rankBefore = getRankInfo(profile.xp);
    const kills = Math.max(0, Number(summary.kills) || 0);
    const deaths = Math.max(0, Number(summary.deaths) || 0);
    const headshots = Math.max(0, Number(summary.headshots) || 0);
    const bestStreak = Math.max(0, Number(summary.bestStreak) || 0);
    const outcome = summary.outcome === 'win' || summary.outcome === 'draw' ? summary.outcome : 'loss';
    const isTeamMvp = Boolean(summary.isMvp);
    const isSoloFirst = Boolean(summary.isSoloFirst);

    // Match XP calculation (cap 150)
    const xpCompletion = 60;
    const xpWin = outcome === 'win' ? 30 : 0;
    const xpKills = Math.min(45, kills * 3);
    const xpBonus = (isTeamMvp || isSoloFirst) ? 15 : 0;
    const matchTotal = Math.min(MAX_MATCH_XP, xpCompletion + xpWin + xpKills + xpBonus);

    // Overview
    const ov = profile.overview;
    ov.matches += 1;
    if (outcome === 'win') ov.wins += 1;
    else if (outcome === 'draw') ov.draws += 1;
    else ov.losses += 1;
    ov.kills += kills;
    ov.deaths += deaths;
    ov.headshots += headshots;
    ov.bestStreak = Math.max(ov.bestStreak, bestStreak);
    if (isTeamMvp) ov.mvpCount += 1;

    // Mode breakdown
    const modeKey = summary.mode || 'tdm';
    const modeEntry = profile.byMode[modeKey] || (profile.byMode[modeKey] = {
      matches: 0, wins: 0, draws: 0, losses: 0, kills: 0, deaths: 0, headshots: 0,
      bestStreak: 0, mvpCount: 0, bestKills: 0, bestRank: null, fastestClearSec: null
    });
    modeEntry.matches += 1;
    if (outcome === 'win') modeEntry.wins += 1;
    else if (outcome === 'draw') modeEntry.draws += 1;
    else modeEntry.losses += 1;
    modeEntry.kills += kills;
    modeEntry.deaths += deaths;
    modeEntry.headshots += headshots;
    modeEntry.bestStreak = Math.max(modeEntry.bestStreak, bestStreak);
    modeEntry.bestKills = Math.max(modeEntry.bestKills, kills);
    if (isTeamMvp) modeEntry.mvpCount += 1;
    if (Number.isFinite(summary.rank) && summary.rank > 0) {
      modeEntry.bestRank = modeEntry.bestRank == null ? summary.rank : Math.min(modeEntry.bestRank, summary.rank);
    }
    if (modeKey === 'gunGame' && summary.cleared && Number.isFinite(summary.clearSec)) {
      modeEntry.fastestClearSec = modeEntry.fastestClearSec == null
        ? summary.clearSec
        : Math.min(modeEntry.fastestClearSec, summary.clearSec);
    }

    // Map breakdown
    const mapKey = summary.map || 'ship';
    const mapEntry = profile.byMap[mapKey] || (profile.byMap[mapKey] = {matches: 0, wins: 0});
    mapEntry.matches += 1;
    if (outcome === 'win') mapEntry.wins += 1;

    // Weapon kills breakdown
    if (summary.weaponKills && typeof summary.weaponKills === 'object') {
      for (const [weaponId, count] of Object.entries(summary.weaponKills)) {
        const n = Math.max(0, Number(count) || 0);
        if (!n) continue;
        profile.byWeapon[weaponId] = (profile.byWeapon[weaponId] || 0) + n;
      }
    }

    // Personal records under exact same configuration
    const recKey = computeRecordKey(summary);
    const existingRec = profile.records[recKey];
    const recordBefore = existingRec ? {...existingRec} : null;
    const newRecords = [];
    if (!existingRec) {
      profile.records[recKey] = {
        mode: modeKey,
        map: mapKey,
        diff: summary.diff || 'normal',
        participants: Number(summary.participants) || 0,
        goal: Number(summary.goal) || 0,
        duration: Number(summary.duration) || 0,
        maxKills: kills,
        maxStreak: bestStreak,
        fastestClearSec: modeKey === 'gunGame' && summary.cleared && Number.isFinite(summary.clearSec)
          ? Number(summary.clearSec.toFixed(2))
          : null
      };
    } else {
      if (kills > existingRec.maxKills) {
        newRecords.push({key: 'maxKills', label: '单局最多击杀', value: kills, prev: existingRec.maxKills});
        existingRec.maxKills = kills;
      }
      if (bestStreak > existingRec.maxStreak) {
        newRecords.push({key: 'maxStreak', label: '单命最高连杀', value: bestStreak, prev: existingRec.maxStreak});
        existingRec.maxStreak = bestStreak;
      }
      if (modeKey === 'gunGame' && summary.cleared && Number.isFinite(summary.clearSec)) {
        const sec = Number(summary.clearSec.toFixed(2));
        if (existingRec.fastestClearSec == null) {
          existingRec.fastestClearSec = sec;
        } else if (sec < existingRec.fastestClearSec) {
          newRecords.push({key: 'fastestClearSec', label: '最快通关用时', value: sec, prev: existingRec.fastestClearSec});
          existingRec.fastestClearSec = sec;
        }
      }
    }

    // Badges
    const nowIso = summary.endedAt || new Date().toISOString();
    const newBadges = [];
    if (ov.matches >= 1) unlockBadge('first_match', nowIso, newBadges);
    if ((profile.byMap.ship?.matches || 0) >= 20) unlockBadge('ship_regular', nowIso, newBadges);
    if (isTeamMvp) unlockBadge('mvp_first', nowIso, newBadges);
    if (bestStreak >= 5) unlockBadge('unstoppable', nowIso, newBadges);
    if (REGULAR_MAPS.every(m => (profile.byMap[m]?.wins || 0) > 0)) unlockBadge('four_maps', nowIso, newBadges);
    if (modeKey === 'tdm' && outcome === 'win' && (Number(summary.maxDeficit) || 0) >= 10) {
      unlockBadge('comeback', nowIso, newBadges);
    }
    if (summary.diff === 'hell' && outcome === 'win') unlockBadge('hell_win', nowIso, newBadges);
    if (summary.diff === 'pro' && outcome === 'win') unlockBadge('pro_win', nowIso, newBadges);
    if (modeKey === 'ffa' && isSoloFirst) unlockBadge('ffa_first', nowIso, newBadges);
    if (modeKey === 'gunGame' && summary.cleared) unlockBadge('gungame_clear', nowIso, newBadges);
    if (modeKey === 'pistol' && isTeamMvp) unlockBadge('pistol_mvp', nowIso, newBadges);
    if ((Number(summary.revenges) || 0) >= 1) unlockBadge('revenge_first', nowIso, newBadges);

    // Daily challenges (attributed to match startDate)
    const startDate = summary.startDate || localDateKey();
    const bucket = ensureDailyBucket(startDate);
    bucket.matches += 1;
    if (!bucket.maps.includes(mapKey)) bucket.maps.push(mapKey);
    bucket.kills += kills;
    bucket.maxStreak = Math.max(bucket.maxStreak, bestStreak);
    if (modeKey === 'ffa' && Number.isFinite(summary.rank) && summary.rank >= 1 && summary.rank <= 3) {
      bucket.ffaTop3 = true;
    }
    if (modeKey === 'gunGame' && (Number(summary.tierReached) || 0) >= 4) {
      bucket.gunGameTier4 = true;
    }
    if (modeKey === 'pistol') {
      bucket.pistolDone = true;
    }

    const dailyTasks = getDailyTasksForDate(startDate);
    const dailyCompleted = [];
    let dailyTotal = 0;
    for (const task of dailyTasks) {
      if (bucket.completed.includes(task.id)) continue;
      const st = taskProgress(task, bucket);
      if (st.done) {
        bucket.completed.push(task.id);
        const capLeft = Math.max(0, 120 - (bucket.claimedXp || 0));
        const award = Math.min(capLeft, task.xp);
        bucket.claimedXp = (bucket.claimedXp || 0) + award;
        dailyTotal += award;
        dailyCompleted.push({...task, xp: award});
      }
    }
    pruneOldDaily(startDate);

    // XP & rank progression
    const totalGain = matchTotal + dailyTotal;
    profile.xp += totalGain;
    const rankAfter = getRankInfo(profile.xp);

    // Recent match list (latest 20)
    const recentEntry = {
      matchId: summary.matchId,
      endedAt: nowIso,
      startDate,
      goal: Number(summary.goal) || 0,
      duration: Number(summary.duration) || 0,
      elapsedSec: summary.elapsedSec ?? null,
      endReason: summary.endReason || '',
      tierDurations: summary.tierDurations || [],
      mode: modeKey,
      map: mapKey,
      diff: summary.diff || 'normal',
      outcome,
      scoreText: summary.scoreText || '',
      rank: summary.rank || null,
      participants: Number(summary.participants) || 0,
      kills,
      deaths,
      headshots,
      bestStreak,
      isMvp: isTeamMvp,
      xp: totalGain,
      newBadges: newBadges.map(b => b.id),
      tierReached: summary.tierReached || null,
      cleared: Boolean(summary.cleared),
      clearSec: summary.clearSec ?? null,
      topRival: summary.topRival || null
    };
    profile.recent.unshift(recentEntry);
    if (profile.recent.length > MAX_RECENT_MATCHES) {
      profile.recent = profile.recent.slice(0, MAX_RECENT_MATCHES);
    }

    profile.settledIds.push(summary.matchId);
    if (profile.settledIds.length > 200) {
      profile.settledIds = profile.settledIds.slice(-200);
    }

    const receipt = {
      alreadySettled: false,
      counted: true,
      matchId: summary.matchId,
      outcome,
      xp: {
        completion: xpCompletion,
        win: xpWin,
        kills: xpKills,
        bonus: xpBonus,
        matchTotal,
        dailyTotal,
        total: totalGain
      },
      newBadges,
      newRecords,
      recordBefore,
      dailyCompleted,
      rankBefore,
      rankAfter,
      levelUp: rankAfter.level > rankBefore.level,
      rankUp: rankAfter.rank !== rankBefore.rank,
      storageWarning: ''
    };
    profile.receipts[summary.matchId] = receipt;
    const receiptKeys = Object.keys(profile.receipts);
    if (receiptKeys.length > 20) {
      for (const oldKey of receiptKeys.slice(0, receiptKeys.length - 20)) {
        delete profile.receipts[oldKey];
      }
    }

    persist();
    receipt.storageWarning = storageWarning;
    return receipt;
  }

  function setTitle(badgeId) {
    if (!badgeId) {
      profile.equippedTitle = '';
      persist();
      return true;
    }
    if (!profile.badges[badgeId]) return false;
    profile.equippedTitle = badgeId;
    persist();
    return true;
  }

  function getEquippedTitleName() {
    if (!profile.equippedTitle) return '';
    return BADGES.find(b => b.id === profile.equippedTitle)?.title || '';
  }

  function getProfile() {
    const rank = getRankInfo(profile.xp);
    const badgeStates = BADGES.map(def => ({
      ...def,
      unlocked: Boolean(profile.badges[def.id]),
      unlockedAt: profile.badges[def.id]?.unlockedAt || null,
      equipped: profile.equippedTitle === def.id,
      ...checkBadgeProgress(def.id)
    }));
    return {
      version: profile.version,
      xp: profile.xp,
      rank,
      equippedTitle: profile.equippedTitle,
      equippedTitleName: getEquippedTitleName(),
      overview: {...profile.overview},
      byMode: {...profile.byMode},
      byMap: {...profile.byMap},
      byWeapon: {...profile.byWeapon},
      records: {...profile.records},
      badges: badgeStates,
      recent: [...profile.recent],
      storageWarning
    };
  }

  load();

  return {
    getProfile,
    setTitle,
    settleMatch,
    getDailyState,
    getStorageWarning: () => storageWarning
  };
}
