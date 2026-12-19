import {isRivalMode, isSoloMode} from './match-rules.js';

export const BOOT_STAGE_LABELS = {
  map: '正在准备地图',
  assets: '正在加载本局外观',
  readying: '即将就绪'
};

export const DIFF_ORDER = ['easy', 'normal', 'hard', 'hell', 'pro'];

const DIFF_LABELS = {
  easy: '简单',
  normal: '普通',
  hard: '困难',
  hell: '地狱',
  pro: '魔王'
};

const QUALITY_LABELS = {
  low: '流畅',
  medium: '均衡',
  high: '高画质'
};

/**
 * Generation-guarded startup state machine (PRD v1.2 §3.1, QA 12-01).
 * Only the latest generation can mutate state or complete boot; stale late results are ignored.
 */
export function createBootController({
  slowMs = 8000,
  onChange = () => {},
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = id => clearTimeout(id)
} = {}) {
  let generation = 0;
  let stage = 'idle';
  let slow = false;
  let failedStage = '';
  let unsupportedReason = '';
  let slowTimer = null;

  function clearSlowTimer() {
    if (slowTimer !== null) {
      clearTimer(slowTimer);
      slowTimer = null;
    }
  }

  function snapshot() {
    return {
      generation,
      stage,
      stageLabel: BOOT_STAGE_LABELS[stage] || '',
      slow,
      failedStage,
      failedStageLabel: BOOT_STAGE_LABELS[failedStage] || failedStage || '初始化场景',
      unsupportedReason
    };
  }

  function armSlowTimer(gen) {
    clearSlowTimer();
    slowTimer = setTimer(() => {
      if (gen !== generation) return;
      if (stage === 'ready' || stage === 'failed' || stage === 'idle') return;
      slow = true;
      onChange(snapshot());
    }, slowMs);
  }

  function beginAttempt() {
    generation += 1;
    const gen = generation;
    stage = 'map';
    slow = false;
    failedStage = '';
    unsupportedReason = '';
    armSlowTimer(gen);
    onChange(snapshot());
    return gen;
  }

  function setStage(gen, nextStage) {
    if (gen !== generation) return false;
    stage = nextStage;
    slow = false;
    armSlowTimer(gen);
    onChange(snapshot());
    return true;
  }

  function complete(gen) {
    if (gen !== generation) return false;
    clearSlowTimer();
    stage = 'ready';
    slow = false;
    failedStage = '';
    unsupportedReason = '';
    onChange(snapshot());
    return true;
  }

  function fail(gen, {reason = '', unsupported = false} = {}) {
    if (gen !== generation) return false;
    clearSlowTimer();
    failedStage = BOOT_STAGE_LABELS[stage] ? stage : (failedStage || 'map');
    stage = 'failed';
    slow = false;
    unsupportedReason = unsupported ? (reason || '当前浏览器或设备不支持 WebGL 3D 渲染') : '';
    onChange(snapshot());
    return true;
  }

  function isCurrent(gen) {
    return gen === generation;
  }

  return {
    beginAttempt,
    setStage,
    complete,
    fail,
    isCurrent,
    getState: snapshot,
    dispose: clearSlowTimer
  };
}

/**
 * Runtime sustained low-FPS advisor (PRD v1.2 §3.1, QA 12-02).
 * Only samples while foreground & playing; triggers after 2 consecutive 10s windows < 30 FPS;
 * prompts at most once per session and never when already on low quality.
 */
export function createFpsAdvisor({
  windowMs = 10000,
  minFps = 30,
  requiredWindows = 2
} = {}) {
  let windowElapsed = 0;
  let windowFrames = 0;
  let consecutiveLow = 0;
  let pendingPrompt = false;
  let promptedThisSession = false;

  function clearCurrentWindow() {
    windowElapsed = 0;
    windowFrames = 0;
  }

  function resetWindow() {
    clearCurrentWindow();
    consecutiveLow = 0;
  }

  function recordFrame(dtMs, {playing = false, hidden = false, quality = 'high'} = {}) {
    if (!playing || hidden) {
      resetWindow();
      return false;
    }
    if (!Number.isFinite(dtMs) || dtMs <= 0) return false;
    // Clamp absurd single-frame resume spikes so tab switches cannot poison a window.
    const clamped = Math.min(dtMs, 500);
    windowElapsed += clamped;
    windowFrames += 1;
    if (windowElapsed >= windowMs) {
      const avgFps = (windowFrames * 1000) / windowElapsed;
      if (avgFps < minFps) consecutiveLow += 1;
      else consecutiveLow = 0;
      clearCurrentWindow();
      if (consecutiveLow >= requiredWindows && quality !== 'low' && !promptedThisSession) {
        pendingPrompt = true;
        return true;
      }
    }
    return false;
  }

  function consumePrompt(quality = 'high') {
    if (!pendingPrompt || promptedThisSession || quality === 'low') return null;
    pendingPrompt = false;
    promptedThisSession = true;
    const targetQuality = quality === 'high' ? 'medium' : 'low';
    return {
      message: '本局画面不够流畅，试试降低画质',
      targetQuality,
      targetLabel: QUALITY_LABELS[targetQuality] || '流畅'
    };
  }

  return {
    recordFrame,
    resetWindow,
    consumePrompt,
    getState: () => ({
      windowElapsed,
      windowFrames,
      consecutiveLow,
      pendingPrompt,
      promptedThisSession
    })
  };
}

/**
 * 60-second playable frame-time sampler for p95 frame time telemetry (PRD v1.2 §3.1).
 */
export function createFrameSampler(targetMs = 60000) {
  let samples = [];
  let elapsedMs = 0;
  let active = false;
  let done = false;
  let dirty = true;
  let cachedSummary = {count: 0, elapsedMs: 0, p95Ms: null, avgFps: null, done: false};

  function start() {
    samples = [];
    elapsedMs = 0;
    active = true;
    done = false;
    dirty = true;
    cachedSummary = {count: 0, elapsedMs: 0, p95Ms: null, avgFps: null, done: false};
  }

  function record(dtMs, {playing = false, hidden = false} = {}) {
    if (!active || done || !playing || hidden) return;
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;
    samples.push(dtMs);
    elapsedMs += dtMs;
    dirty = true;
    if (elapsedMs >= targetMs) {
      done = true;
      active = false;
    }
  }

  function summary() {
    if (!dirty) return cachedSummary;
    dirty = false;
    if (!samples.length) {
      cachedSummary = {count: 0, elapsedMs: 0, p95Ms: null, avgFps: null, done};
      return cachedSummary;
    }
    const sorted = [...samples].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    const p95Ms = Number(sorted[idx].toFixed(2));
    const avgFps = elapsedMs > 0 ? Number(((samples.length * 1000) / elapsedMs).toFixed(1)) : null;
    cachedSummary = {count: samples.length, elapsedMs: Math.round(elapsedMs), p95Ms, avgFps, done};
    return cachedSummary;
  }

  return {start, record, summary};
}

/**
 * First-match frustration difficulty step-down offer (PRD v1.2 §3.2, QA 12-04).
 */
export function getFrustrationOffer({
  isFirstMatchOfSession = false,
  online = false,
  participated = false,
  mode = 'tdm',
  diff = 'normal',
  outcome = 'loss',
  maxZeroKillDeathStreak = 0
} = {}) {
  if (!isFirstMatchOfSession || online || !participated || outcome !== 'loss') return null;
  if (!isRivalMode(mode)) return null;
  const idx = DIFF_ORDER.indexOf(diff);
  if (idx <= 0) return null; // 'easy' or unknown
  if ((Number(maxZeroKillDeathStreak) || 0) < 3) return null;
  const targetDiff = DIFF_ORDER[idx - 1];
  const targetLabel = DIFF_LABELS[targetDiff] || targetDiff;
  return {
    targetDiff,
    targetLabel,
    buttonText: `调低一档再试（${targetLabel}）`
  };
}

function formatSec(sec) {
  if (!Number.isFinite(sec)) return '—';
  return `${Number(sec.toFixed(1))} 秒`;
}

/**
 * Select the single evidence-based next-step target line for the post-match first screen
 * (PRD v1.2 §4.2, QA 12-06).
 */
export function selectGoalLine({
  res,
  data,
  receipt,
  dailyState
} = {}) {
  const mode = data?.mode || res?.mode || 'tdm';
  const solo = isSoloMode(mode);

  // 1. Broken same-condition personal record takes highest priority.
  if (receipt?.counted && Array.isArray(receipt.newRecords) && receipt.newRecords.length > 0) {
    const rec = receipt.newRecords[0];
    if (rec.key === 'fastestClearSec') {
      return `新个人纪录：最快通关 ${formatSec(rec.value)}${rec.prev != null ? `（上次 ${formatSec(rec.prev)}）` : ''}`;
    }
    return `新个人纪录：${rec.label} ${rec.value}${rec.prev != null ? `（上次 ${rec.prev}）` : ''}`;
  }

  // 2. Mode-specific priority prompt.
  let line = '';
  if (mode === 'ffa') {
    const board = Array.isArray(data?.scoreboard) ? data.scoreboard : [];
    const me = board.find(r => r.isPlayer);
    const myRank = Number(data?.rank ?? res?.rank ?? me?.rank ?? 0);
    const myScore = Number(me?.score ?? 0);
    const leader = board[0];
    const third = board[2] || board.find(r => r.rank === 3);

    if (myRank === 1 && leader) {
      const tiedFirst = board.filter(r => r.rank === 1);
      if (tiedFirst.length > 1) {
        line = `与 ${tiedFirst.length - 1} 名对手并列第 1 名（${myScore} 分）`;
      } else {
        const runnerUp = board.find(r => !r.isPlayer);
        if (runnerUp) {
          const lead = myScore - Number(runnerUp.score || 0);
          if (lead > 0) line = `第 1 名，领先第二名 ${lead} 分`;
          else if (data?.tieNote && data.tieNote !== '完全并列') line = `与第二名同分（${myScore} 分），凭${data.tieNote}居首`;
          else line = `以 ${myScore} 分夺得第 1 名`;
        }
      }
    } else if ((myRank === 2 || myRank === 3) && leader) {
      const gap = Number(leader.score || 0) - myScore;
      if (gap > 0) line = `榜首 ${leader.score} 分，本局相差 ${gap} 分`;
      else if (data?.tieNote && data.tieNote !== '完全并列') line = `与榜首同分（${myScore} 分），当前因${data.tieNote}落后`;
      else line = `与榜首并列 ${myScore} 分`;
    } else if (myRank > 3 && third) {
      const gap = Number(third.score || 0) - myScore;
      if (gap > 0) line = `第三名 ${third.score} 分，本局相差 ${gap} 分`;
      else if (myRank === third.rank) line = `与第三名并列 ${myScore} 分`;
      else if (data?.tieNote && data.tieNote !== '完全并列') line = `与第三名同分（${myScore} 分），因${data.tieNote}暂列第 ${myRank} 名`;
      else line = `与第三名同分（${myScore} 分），本局位列第 ${myRank} 名`;
    }
  } else if (mode === 'gunGame') {
    const cleared = Boolean(res?.cleared);
    if (cleared && Number.isFinite(res?.clearSec)) {
      const prevBest = receipt?.recordBefore?.fastestClearSec;
      if (Number.isFinite(prevBest)) {
        const diff = Number((res.clearSec - prevBest).toFixed(1));
        line = diff > 0
          ? `总用时 ${formatSec(res.clearSec)}，距同条件最快纪录（${formatSec(prevBest)}）差 ${diff} 秒`
          : `总用时 ${formatSec(res.clearSec)}，追平同条件最快纪录`;
      } else {
        line = `通关总用时 ${formatSec(res.clearSec)}，已建立同条件纪录基准`;
      }
    } else {
      const tier = Number(res?.tierReached ?? data?.tier ?? 1);
      const total = Number(data?.tierTotal ?? res?.kills ?? 0);
      const remain = Math.max(0, 10 - total);
      const timeoutNote = res?.endReason === 'timeout' && res?.outcome === 'win' ? '（超时领先，未通关）' : '';
      line = `停留在第 ${tier}/6 阶，进度 ${total}/10（距通关差 ${remain} 击杀）${timeoutNote}`;
    }
  } else if (mode === 'tdm' || mode === 'pistol' || mode === 'headshot') {
    const share = res?.teamKillShare;
    const prevMaxKills = receipt?.recordBefore?.maxKills;
    const kills = Number(res?.kills ?? data?.kills ?? 0);
    if (Number.isFinite(prevMaxKills) && prevMaxKills > kills) {
      const gap = prevMaxKills - kills;
      line = `距同条件个人最高（${prevMaxKills} 击杀）相差 ${gap} 击杀`;
    } else if (Number.isFinite(share)) {
      line = `贡献了全队 ${share}% 的击杀得分`;
    } else if (Number.isFinite(prevMaxKills) && prevMaxKills === kills && kills > 0) {
      line = `追平同条件个人最高（${prevMaxKills} 击杀）`;
    }
  } else {
    // Sniper, knife, duel, breach: use existing score / personal performance / round result.
    if (mode === 'breach' && data?.breach) {
      const myScore = data.score?.[data.team] ?? 0;
      const oppScore = data.score?.[1 - data.team] ?? 0;
      line = `最终回合比分 ${myScore} 比 ${oppScore}，个人 ${data.kills ?? 0} 击杀 / ${data.deaths ?? 0} 阵亡`;
    } else if (mode === 'duel') {
      const myScore = data?.score?.[data.team] ?? 0;
      const oppScore = data?.score?.[1 - data.team] ?? 0;
      line = `单挑比分 ${myScore} 比 ${oppScore}，命中率 ${data?.accuracy ?? 0}%`;
    } else if (mode === 'knife' || mode === 'sniper') {
      const myScore = data?.score?.[data.team] ?? 0;
      const oppScore = data?.score?.[1 - data.team] ?? 0;
      line = `队伍比分 ${myScore} 比 ${oppScore}，个人 ${data?.kills ?? 0} 击杀 · 最高 ${data?.bestStreak ?? 0} 连杀`;
    }
  }

  if (line) return line;

  // 3. Fallback chain: rival head-to-head -> participated daily challenge -> omit.
  if (res?.topRival) {
    return `宿敌交手：你与 ${res.topRival.name} ${res.topRival.playerKills} 比 ${res.topRival.botKills}`;
  }
  if (receipt?.counted && dailyState?.tasks?.length) {
    const active = dailyState.tasks.find(t => !t.done && t.progress > 0) || dailyState.tasks.find(t => t.done);
    if (active) {
      return `今日挑战：${active.title}（${active.progress}/${active.target}）`;
    }
  }
  void solo;
  return '';
}

/**
 * Determine the single secondary action button on post-match screen (PRD v1.2 §4.2).
 * Priority: 1) newly unlocked '挑战魔王' -> 2) eligible difficulty step-down -> 3) legal '随机换图'.
 */
export function selectSecondaryAction({
  online = false,
  mode = 'tdm',
  justUnlockedPro = false,
  frustrationOffer = null,
  canSwapMap = false
} = {}) {
  if (online) return null;
  if (justUnlockedPro) {
    return {kind: 'pro', id: 'tryPro', label: '挑战魔王', className: 'secondary proBtn'};
  }
  if (frustrationOffer) {
    return {
      kind: 'stepDown',
      id: 'stepDownDiff',
      label: frustrationOffer.buttonText,
      targetDiff: frustrationOffer.targetDiff,
      className: 'secondary'
    };
  }
  if (canSwapMap && mode !== 'breach') {
    return {kind: 'swapMap', id: 'swapMap', label: '随机换图', className: 'secondary'};
  }
  return null;
}
