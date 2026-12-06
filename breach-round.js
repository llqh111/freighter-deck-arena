export const breachRules = {
  size: 5, sizes: [3, 5], goals: [4, 6], goal: 4, half: 3,
  prep: 2.6, halfPrep: 3.4, duration: 65, fuse: 28,
  plant: 2.5, defuse: 4.2, intermission: 3.4
};

export const sideName = ['防守', '进攻'];

export function createBreachRound(site, targetGoal = breachRules.goal, teamSize = breachRules.size) {
  const within = (a, point, radius) => Math.hypot(a.x - point.x, a.z - point.z) <= radius && Math.abs(a.y - (point.y ?? 0)) < .85;
  const size = breachRules.sizes.includes(teamSize) ? teamSize : breachRules.size;
  const smokeQuota = size >= 5 ? 2 : 1;
  const half = Math.max(1, targetGoal - 1);
  const round = {
    number: 0, site, size, smokeQuota, goal: targetGoal, half,
    score: [0, 0], alive: [0, 0], history: [],
    phase: 'prep', remaining: breachRules.prep
  };
  const sideOf = team => team === round.attack ? 1 : 0;

  function reset(carrier) {
    const nextNum = round.number + 1;
    const changed = round.number === half;
    Object.assign(round, {
      number: nextNum,
      phase: 'prep',
      remaining: changed ? breachRules.halfPrep : breachRules.prep,
      bomb: {status: 'carried', carrier, position: null},
      action: null,
      progress: 0,
      smoke: [smokeQuota, smokeQuota],
      result: null,
      changedSides: changed
    });
  }

  function available(actor) {
    if (!actor?.alive || round.phase !== 'live') return null;
    const {bomb} = round;
    if (actor.team === round.attack) {
      if (bomb.status === 'dropped' && within(actor, bomb.position, 1.35)) return 'pickup';
      if (bomb.status === 'carried' && bomb.carrier === actor && within(actor, site, site.radius)) return 'plant';
    } else if (bomb.status === 'planted' && within(actor, bomb.position, 1.55)) return 'defuse';
    return null;
  }

  function settle(winner, reason, events) {
    round.score[winner]++;
    round.result = {number: round.number, attack: round.attack, winner, reason};
    round.history.push(round.result);
    round.phase = 'between';
    round.remaining = breachRules.intermission;
    round.action = null;
    round.progress = 0;
    events.push({type: 'settled', winner, reason});
    return events;
  }

  function tick(dt, units, wants) {
    const events = [];
    const alive = [0, 0];
    for (const actor of units) if (actor.alive) alive[actor.team]++;
    round.alive[0] = alive[0];
    round.alive[1] = alive[1];

    if (round.phase === 'prep') {
      const prevSec = Math.ceil(round.remaining);
      round.remaining = Math.max(0, round.remaining - dt);
      const nextSec = Math.ceil(round.remaining);
      if (nextSec !== prevSec && nextSec > 0 && nextSec <= 3) events.push({type: 'prepTick', sec: nextSec});
      if (round.remaining <= 0) {
        round.phase = 'live';
        round.remaining = breachRules.duration;
        events.push({type: 'live'});
      }
      return events;
    }

    if (round.phase !== 'live') return events;

    const {bomb} = round;
    if (bomb.status === 'carried' && !bomb.carrier?.alive) {
      const {x, y, z} = bomb.carrier;
      Object.assign(bomb, {status: 'dropped', carrier: null, position: {x, y, z}});
      events.push({type: 'dropped', position: bomb.position});
    }

    // Auto-pickup dropped C4 when any living attacker steps onto it (CS2 / Valorant feel)
    if (bomb.status === 'dropped') {
      const picker = units.find(a => a.alive && a.team === round.attack && within(a, bomb.position, 1.35));
      if (picker) {
        Object.assign(bomb, {status: 'carried', carrier: picker, position: null});
        events.push({type: 'pickup', actor: picker});
      }
    }

    const defend = 1 - round.attack;
    const remaining = Math.max(0, round.remaining - dt);
    if (!alive[defend]) return settle(round.attack, 'defenders-eliminated', events);
    if (bomb.status === 'planted') {
      // Attackers still win on detonation even if eliminated after planting.
      if (!remaining) {
        events.push({type: 'detonated', position: {...bomb.position}});
        return settle(round.attack, 'detonated', events);
      }
    } else {
      if (!alive[round.attack]) return settle(defend, 'attackers-eliminated', events);
      if (!remaining) return settle(defend, 'timeout', events);
    }
    round.remaining = remaining;

    const previous = round.action;
    const canAct = actor => {
      const k = available(actor);
      return (k === 'plant' || k === 'defuse') && wants(actor, k);
    };
    const actor = previous && canAct(previous.actor) ? previous.actor : units.find(canAct);
    const kind = actor ? available(actor) : null;
    if (!kind || kind === 'pickup') {
      round.action = null;
      round.progress = 0;
      return events;
    }

    if (previous?.actor !== actor || previous.kind !== kind) {
      round.action = {actor, kind, time: 0, keyTick: 0};
      events.push({type: kind === 'plant' ? 'plantStart' : 'defuseStart', actor, position: kind === 'defuse' ? bomb.position : {x: actor.x, y: actor.y, z: actor.z}});
    }
    round.action.time += dt;
    if (kind === 'plant') {
      const ticks = Math.floor(round.action.time / .36);
      if (ticks > round.action.keyTick && round.action.time < breachRules.plant - .1) {
        round.action.keyTick = ticks;
        events.push({type: 'plantKey', actor, position: {x: actor.x, y: actor.y, z: actor.z}});
      }
    }
    round.progress = Math.min(1, round.action.time / breachRules[kind]);
    if (round.progress < 1) return events;

    if (kind === 'defuse') {
      events.push({type: 'defused', actor, position: {...bomb.position}});
      return settle(defend, 'defused', events);
    }
    Object.assign(bomb, {status: 'planted', carrier: null, position: {x: actor.x, y: actor.y, z: actor.z}});
    round.remaining = breachRules.fuse;
    round.action = null;
    round.progress = 0;
    events.push({type: 'planted', actor, position: {...bomb.position}});
    return events;
  }

  return Object.assign(round, {reset, available, sideOf, tick});
}
