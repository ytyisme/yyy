import {FIELD_SIZE, getTrack, longSlopeDrop, hasNarrowSection, hasSharpCorner} from './race-track.mjs';
import {
  RACE_BUILD_ID, COUNTDOWN_SECONDS, formatSpeed, npcCountFor, humanLabel,
  createCar, resetCarToGrid, stepCar, npcInput, rankRacers, createField, PERSONALITIES, PLAYER_COLORS, clamp
} from './race-car.mjs';

export {
  RACE_BUILD_ID, COUNTDOWN_SECONDS, FIELD_SIZE, formatSpeed, npcCountFor,
  humanLabel, rankRacers, PERSONALITIES, PLAYER_COLORS, clamp
};

export const PHASE = {
  intro: 'intro',
  countdown: 'countdown',
  racing: 'racing',
  finished: 'finished'
};

export function createRaceGame(options={}){
  const track = options.track || getTrack();
  const clock = options.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000);
  const random = options.random || Math.random;
  const state = {
    phase: PHASE.intro,
    goAt: 0,
    startedAt: 0,
    raceId: options.raceId || 'local',
    localId: options.localId || 'local',
    online: false,
    netNote: '尚未连接联机服务，先用本地 NPC 补位。',
    serverAuthNpcs: false,
    cars: [],
    player: null,
    ranking: [],
    field: FIELD_SIZE,
    countdownLeft: COUNTDOWN_SECONDS,
    result: null,
    raceTime: 0,
    hint: '超长下坡起步。3 秒倒计时结束后才能发车。窄路和急弯请减速。',
    track
  };

  function setCars(cars, localId=state.localId){
    state.cars = cars;
    state.localId = localId;
    state.player = cars.find(c => c.id === localId) || cars.find(c => c.kind === 'player') || cars[0];
    state.ranking = rankRacers(state.cars);
  }

  function setupSolo(){
    setCars(createField({
      track,
      humans: [{id: state.localId, name:'你', slot:0}]
    }), state.localId);
    state.serverAuthNpcs = false;
  }

  setupSolo();

  function applyRemote(payload){
    if(!payload) return;
    if(payload.playerId) state.localId = payload.playerId;
    if(payload.raceId) state.raceId = payload.raceId;
    if(typeof payload.goAt === 'number') state.goAt = payload.goAt;
    if(payload.phase && payload.phase !== PHASE.intro) state.phase = payload.phase;
    state.online = true;
    state.serverAuthNpcs = true;
    const humans = [{id: state.localId, name:'你', slot: payload.slot ?? state.player?.slot ?? 0}];
    const peerCars = (payload.peers || []).map((p, i) => ({
      id: p.id,
      name: p.name || ('玩家' + (i + 2)),
      kind: 'player',
      slot: p.slot,
      color: p.color,
      x: p.x, y: p.y, z: p.z, yaw: p.yaw,
      speed: p.speed || 0, s: p.s || 0, lateral: p.lateral || 0,
      finished: !!p.finished, finishTime: p.finishTime ?? null,
      remote: true
    }));
    const npcCars = (payload.npcs || []).map(n => ({
      id: n.id,
      name: n.name,
      kind: 'npc',
      slot: n.slot,
      color: n.color,
      personality: PERSONALITIES.find(p => p.id === n.personalityId) || null,
      x: n.x, y: n.y, z: n.z, yaw: n.yaw,
      speed: n.speed || 0, s: n.s || 0, lateral: n.lateral || 0,
      finished: !!n.finished, finishTime: n.finishTime ?? null,
      remote: true
    }));
    const self = state.player && state.player.id === state.localId ? state.player : createCar({
      id: state.localId, name:'你', kind:'player', slot: payload.slot ?? 0, track
    });
    if(payload.you && !self._spawned){
      self.x = payload.you.x; self.y = payload.you.y; self.z = payload.you.z; self.yaw = payload.you.yaw;
      self.s = payload.you.s; self.slot = payload.you.slot ?? self.slot;
      self._spawned = true;
    }
    setCars([self, ...peerCars, ...npcCars], state.localId);
  }

  function adoptRemoteCar(local, remote){
    if(!remote || local.id === state.localId) return local;
    const blend = 0.45;
    local.x += (remote.x - local.x) * blend;
    local.y += (remote.y - local.y) * blend;
    local.z += (remote.z - local.z) * blend;
    local.yaw += wrapish(remote.yaw - local.yaw) * blend;
    local.speed = remote.speed;
    local.s = remote.s;
    local.lateral = remote.lateral;
    local.finished = !!remote.finished;
    local.finishTime = remote.finishTime;
    local.name = remote.name || local.name;
    return local;
  }

  function wrapish(a){
    let x = a;
    while(x > Math.PI) x -= Math.PI * 2;
    while(x < -Math.PI) x += Math.PI * 2;
    return x;
  }

  function startCountdown(at=clock()){
    state.phase = PHASE.countdown;
    state.goAt = at + COUNTDOWN_SECONDS;
    state.startedAt = 0;
    state.raceTime = 0;
    state.result = null;
    state.countdownLeft = COUNTDOWN_SECONDS;
    state.hint = '倒计时结束前不能发车。';
    for(const car of state.cars){
      resetCarToGrid(car, track, car.slot);
    }
  }

  function beginLocalRace(){
    setupSolo();
    startCountdown(clock());
    state.netNote = '单机补位：9 辆 NPC 参赛，不是联机玩家。';
    state.online = false;
    state.serverAuthNpcs = false;
  }

  function restartLocal(){
    beginLocalRace();
  }

  function tick(dt, input){
    const t = clock();
    const step = clamp(dt, 0, 0.05, 0);
    if(state.phase === PHASE.intro) return snapshot();
    if(state.phase === PHASE.countdown){
      state.countdownLeft = Math.max(0, state.goAt - t);
      if(state.countdownLeft <= 0){
        state.phase = PHASE.racing;
        state.startedAt = t;
        state.countdownLeft = 0;
        state.hint = '发车！窄路和急弯记得刹车。';
      }
    }
    const canMove = state.phase === PHASE.racing;
    if(canMove) state.raceTime = Math.max(0, t - state.startedAt);
    if(state.player) stepCar(state.player, canMove ? (input || {}) : {throttle:0, brake:0, steer:0}, step, track, canMove, t);
    if(!state.serverAuthNpcs && (state.phase === PHASE.racing || state.phase === PHASE.countdown)){
      for(const car of state.cars){
        if(car.kind !== 'npc') continue;
        const ai = canMove ? npcInput(car, track, step, random, t) : {throttle:0, brake:0, steer:0};
        stepCar(car, ai, step, track, canMove, t);
      }
    }
    state.ranking = rankRacers(state.cars);
    if(state.player && state.player.finished && state.phase === PHASE.racing){
      state.phase = PHASE.finished;
      state.result = {
        place: state.player.place,
        time: state.player.finishTime != null ? Math.max(0, state.player.finishTime - state.startedAt) : state.raceTime,
        total: state.cars.length
      };
      state.hint = '你已经完赛。可以再赛一次。';
    }
    return snapshot();
  }

  function snapshot(){
    const speedText = formatSpeed(state.player ? state.player.speed : 0);
    const countText = state.phase === PHASE.countdown
      ? (state.countdownLeft > 0 ? String(Math.ceil(state.countdownLeft)) : '开始')
      : '';
    return {
      phase: state.phase,
      goAt: state.goAt,
      startedAt: state.startedAt,
      raceId: state.raceId,
      localId: state.localId,
      online: state.online,
      netNote: state.netNote,
      cars: state.cars,
      player: state.player,
      ranking: state.ranking,
      countdownLeft: state.countdownLeft,
      countdownText: countText,
      raceTime: state.raceTime,
      result: state.result,
      hint: state.hint,
      speedText,
      track,
      canMove: state.phase === PHASE.racing
    };
  }

  return {
    state,
    track,
    snapshot,
    tick,
    startCountdown,
    beginLocalRace,
    restartLocal,
    applyRemote,
    adoptRemoteCar,
    setCars,
    setupSolo,
    features: {
      longSlope: longSlopeDrop(track),
      narrow: hasNarrowSection(track),
      sharp: hasSharpCorner(track),
      length: track.length
    }
  };
}
