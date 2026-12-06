export const breachRules = {
  size: 3, goals: [4], goal: 4, half: 3,
  duration: 65, fuse: 28, plant: 2.4, defuse: 4, intermission: 3,
  primary: 'm4a1', melee: 'knife'
};

export const sideName = ['防守', '进攻'];

export function createBreachRound(site) {
  const within = (a, point, radius) => Math.hypot(a.x - point.x, a.z - point.z) <= radius && Math.abs(a.y - (point.y ?? 0)) < .65;
  const round = {number: 0, site, score: [0, 0], history: []};
  const sideOf = team => team === round.attack ? 1 : 0;

  function reset(carrier) {
    Object.assign(round, {
      number: round.number + 1, phase: 'live', remaining: breachRules.duration,
      bomb: {status: 'carried', carrier, position: null},
      action: null, progress: 0, smoke: [true, true], result: null,
      changedSides: round.number === breachRules.half
    });
  }

  function available(actor) {
    if (!actor?.alive || round.phase !== 'live') return null;
    const {bomb} = round;
    if (actor.team === round.attack) {
      if (bomb.status === 'dropped' && within(actor, bomb.position, 1.15)) return 'pickup';
      if (bomb.status === 'carried' && bomb.carrier === actor && within(actor, site, site.radius)) return 'plant';
    } else if (bomb.status === 'planted' && within(actor, bomb.position, 1.4)) return 'defuse';
    return null;
  }

  function settle(winner, reason) {
    round.score[winner]++;
    round.result = {number: round.number, attack: round.attack, winner, reason};
    round.history.push(round.result);
    round.phase = 'between';
    round.remaining = breachRules.intermission;
    round.action = null;
    round.progress = 0;
  }

  function tick(dt, units, wants) {
    const {bomb} = round;
    if (bomb.status === 'carried' && !bomb.carrier.alive) {
      const {x, y, z} = bomb.carrier;
      Object.assign(bomb, {status: 'dropped', carrier: null, position: {x, y, z}});
    }
    const alive = [0, 0];
    for (const actor of units) if (actor.alive) alive[actor.team]++;
    const defend = 1 - round.attack;
    const remaining = Math.max(0, round.remaining - dt);
    if (bomb.status === 'planted') {
      // The attackers can win on the fuse even after losing their last player.
      if (!remaining) return settle(round.attack, 'detonated');
    } else {
      if (!alive[round.attack]) return settle(defend, 'attackers-eliminated');
      if (!alive[defend]) return settle(round.attack, 'defenders-eliminated');
      if (!remaining) return settle(defend, 'timeout');
    }
    round.remaining = remaining;

    const previous = round.action;
    const canAct = actor => available(actor) && wants(actor);
    const actor = previous && canAct(previous.actor) ? previous.actor : units.find(canAct);
    const kind = available(actor);
    if (!kind) {
      round.action = null;
      round.progress = 0;
      return;
    }
    if (kind === 'pickup') {
      Object.assign(bomb, {status: 'carried', carrier: actor, position: null});
      return;
    }
    if (previous?.actor !== actor || previous.kind !== kind) round.action = {actor, kind, time: 0};
    round.action.time += dt;
    round.progress = Math.min(1, round.action.time / breachRules[kind]);
    if (round.progress < 1) return;
    if (kind === 'defuse') return settle(defend, 'defused');
    Object.assign(bomb, {status: 'planted', carrier: null, position: {x: actor.x, y: actor.y, z: actor.z}});
    round.remaining = breachRules.fuse;
    round.action = null;
    round.progress = 0;
  }

  return Object.assign(round, {reset, available, sideOf, tick});
}
