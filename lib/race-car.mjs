import {
  FIELD_SIZE, getTrack, poseAt, projectPoint, slopeAt, upcomingWindow,
  wrapAngle, gridPose, rightOf
} from './race-track.mjs';


export const RACE_BUILD_ID = 'race-20261121b';
export const COUNTDOWN_SECONDS = 3;
export const FINISH_MARGIN = 1.2;

export const CAR = {
  halfWidth: 0.9,
  halfLength: 2.15,
  height: 1.42,
  wheelbase: 2.55,
  engine: 16,
  brake: 24,
  roll: 1.55,
  drag: 0.042,
  dragQ: 0.00215,
  maxSpeed: 62,
  reverseMax: 10,
  grip: 13.5
};

export const WHEEL = {radius:0.32, frontZ:1.28, rearZ:-1.28, halfTrack:0.82};

export function roadAttitude(track, s, lateral=0){
  const front = poseAt(track, s + WHEEL.frontZ, lateral);
  const rear = poseAt(track, s + WHEEL.rearZ, lateral);
  const mid = poseAt(track, s, lateral);
  const horiz = Math.hypot(front.x - rear.x, front.z - rear.z) || 1e-6;
  const pitch = Math.atan2(rear.y - front.y, horiz);
  return {x:mid.x, y:mid.y, z:mid.z, yaw:mid.yaw, s:mid.s, lateral:mid.lateral, width:mid.width, grade:mid.grade, pitch, yFront:front.y, yRear:rear.y};
}

export function localToWorld(car, lx, ly, lz){
  const pitch = car.pitch || 0;
  const yaw = car.yaw || 0;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const y1 = ly * cp - lz * sp;
  const z1 = ly * sp + lz * cp;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const x2 = lx * cy + z1 * sy;
  const z2 = -lx * sy + z1 * cy;
  return {x:(car.x || 0) + x2, y:(car.y || 0) + y1, z:(car.z || 0) + z2};
}

export function wheelBottomWorld(car, side=1, front=true){
  return localToWorld(
    car,
    WHEEL.halfTrack * side,
    0,
    front ? WHEEL.frontZ : WHEEL.rearZ
  );
}

export const PLAYER_COLORS = [
  '#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a',
  '#00838f', '#ad1457', '#4527a0', '#558b2f', '#4e342e'
];

export const PERSONALITIES = [
  {id:'steady', name:'NPC 稳重', speedMul:0.96, look:22, skill:0.92, mistake:0.08},
  {id:'rash', name:'NPC 莽撞', speedMul:1.08, look:12, skill:0.7, mistake:0.38},
  {id:'rookie', name:'NPC 新手', speedMul:0.84, look:16, skill:0.58, mistake:0.42},
  {id:'careful', name:'NPC 谨慎', speedMul:0.88, look:26, skill:0.9, mistake:0.1},
  {id:'drifter', name:'NPC 漂移', speedMul:1.02, look:14, skill:0.78, mistake:0.28},
  {id:'warm', name:'NPC 慢热', speedMul:0.9, look:20, skill:0.8, mistake:0.16},
  {id:'nervous', name:'NPC 紧张', speedMul:0.86, look:18, skill:0.66, mistake:0.32},
  {id:'focused', name:'NPC 认真', speedMul:1.0, look:22, skill:0.94, mistake:0.06},
  {id:'lost', name:'NPC 迷路', speedMul:0.8, look:13, skill:0.55, mistake:0.48}
];

export function clamp(value, lo, hi, fallback=0){
  const n = Number(value);
  if(!Number.isFinite(n)) return fallback;
  return Math.min(hi, Math.max(lo, n));
}

export function formatSpeed(mps){
  const kmh = Math.round(clamp(Math.abs(mps), 0, 400, 0) * 3.6);
  return kmh + ' km/h';
}

export function npcCountFor(humanCount, field=FIELD_SIZE){
  const humans = clamp(Math.floor(humanCount), 0, field, 0);
  return Math.max(0, field - humans);
}

export function humanLabel(index){
  return index <= 1 ? '你' : ('玩家' + index);
}

export function createCar({id, name, kind, slot, color, personality, track}={}){
  const road = track || getTrack();
  const pose = gridPose(road, slot ?? 0);
  const att = roadAttitude(road, pose.s, pose.lateral);
  return {
    id: id || 'car',
    name: name || '车手',
    kind: kind === 'npc' ? 'npc' : 'player',
    slot: slot ?? 0,
    color: color || PLAYER_COLORS[(slot ?? 0) % PLAYER_COLORS.length],
    personality: personality || null,
    x: pose.x, y: att.y, z: pose.z, yaw: pose.yaw, pitch: att.pitch,
    speed: 0, steer: 0, s: pose.s, lateral: pose.lateral,
    finished: false, finishTime: null, hit: 0, recovering: 0,
    mistake: null, mistakeT: 0, nextMistake: 2 + (slot ?? 0) * 0.37,
    place: slot ?? 0
  };
}

export function resetCarToGrid(car, track, slot=car.slot){
  const pose = gridPose(track, slot);
  car.slot = slot;
  const att = roadAttitude(track, pose.s, pose.lateral);
  car.x = att.x; car.y = att.y; car.z = att.z; car.yaw = att.yaw; car.pitch = att.pitch;
  car.speed = 0; car.steer = 0; car.s = pose.s; car.lateral = pose.lateral;
  car.finished = false; car.finishTime = null; car.hit = 0; car.recovering = 0;
  car.mistake = null; car.mistakeT = 0;
}

export function recoverCar(car, track){
  const s = clamp(car.s || 0, 0, Math.max(0, track.length - 3), 0);
  const pose = poseAt(track, s, 0);
  const att = roadAttitude(track, pose.s, 0);
  car.x = att.x; car.y = att.y; car.z = att.z; car.yaw = att.yaw; car.pitch = att.pitch;
  car.lateral = 0;
  car.s = pose.s;
  car.speed = Math.max(0, Math.min(car.speed, 10)) * 0.3;
  car.steer = 0;
  car.recovering = 0.9;
  car.hit = 0;
}

export function stepCar(car, input, dt, track, canMove, now=0){
  const t = clamp(dt, 0, 0.08, 0);
  if(car.recovering > 0) car.recovering = Math.max(0, car.recovering - t);
  if(car.finished){
    car.speed = Math.max(0, car.speed - 18 * t);
    const hold = roadAttitude(track, track.length - 0.4, clamp(car.lateral, -2, 2, 0));
    car.x = hold.x; car.y = hold.y; car.z = hold.z; car.yaw = hold.yaw; car.pitch = hold.pitch;
    car.s = track.length;
    return car;
  }
  if(!canMove){
    car.speed = 0;
    car.steer = 0;
    return car;
  }
  const throttle = clamp(input && input.throttle, 0, 1, 0);
  const brake = clamp(input && input.brake, 0, 1, 0);
  const steerIn = clamp(input && input.steer, -1, 1, 0);
  const proj = projectPoint(track, car.x, car.z) || poseAt(track, car.s || 0, 0);
  const slope = slopeAt(track, proj.s);
  const align = Math.cos(wrapAngle(car.yaw - proj.yaw));
  const gAlong = 9.81 * (-slope) * align;

  const maxSteer = 0.6 / (1 + Math.abs(car.speed) * 0.046);
  const blend = 1 - Math.exp(-10 * t);
  car.steer += (steerIn * maxSteer - car.steer) * blend;

  let acc = throttle * CAR.engine;
  if(brake > 0){
    acc -= brake * CAR.brake * (Math.abs(car.speed) < 0.35 ? Math.sign(car.speed || 1) : Math.sign(car.speed || 1));
  }
  acc -= Math.sign(car.speed || 0) * (CAR.roll + CAR.drag * Math.abs(car.speed) + CAR.dragQ * car.speed * car.speed);
  acc += gAlong;
  car.speed += acc * t;
  car.speed = clamp(car.speed, -CAR.reverseMax, CAR.maxSpeed, 0);
  if(brake > 0.85 && Math.abs(car.speed) < 0.45) car.speed = 0;

  const yawRate = Math.abs(car.speed) < 0.25 ? 0 : (car.speed / CAR.wheelbase) * Math.tan(car.steer);
  const latNeed = Math.abs(yawRate * car.speed);
  let slip = 1;
  if(latNeed > CAR.grip){
    slip = CAR.grip / latNeed;
    car.speed *= Math.max(0.4, 1 - 1.8 * t * (1 - slip));
  }
  car.yaw = wrapAngle(car.yaw + yawRate * slip * t);
  car.x += Math.sin(car.yaw) * car.speed * t;
  car.z += Math.cos(car.yaw) * car.speed * t;

  const hit = projectPoint(track, car.x, car.z) || proj;
  const limit = Math.max(0.15, hit.width / 2 - CAR.halfWidth);
  const off = Math.abs(hit.lateral);
  if(off > limit){
    const overflow = off - limit;
    const side = Math.sign(hit.lateral) || 1;
    const r = rightOf(hit.yaw);
    car.x -= r.x * side * overflow;
    car.z -= r.z * side * overflow;
    const penalty = Math.min(0.7, 0.12 * overflow + 0.25 * t * Math.abs(car.speed));
    car.speed *= Math.max(0.28, 1 - penalty);
    car.yaw = wrapAngle(car.yaw - side * Math.min(0.35, 0.12 * overflow));
    car.hit = overflow;
  }else{
    car.hit = 0;
  }

  const after = projectPoint(track, car.x, car.z) || hit;
  if(after.dist > 14 || Math.abs(after.lateral) > after.width / 2 + 7){
    recoverCar(car, track);
  }else{
    const att = roadAttitude(track, after.s, after.lateral);
    car.y = att.y;
    car.pitch = att.pitch;
    car.s = after.s;
    car.lateral = after.lateral;
  }
  if(car.s >= track.length - FINISH_MARGIN){
    car.finished = true;
    car.finishTime = now;
    car.s = track.length;
    car.speed = Math.min(car.speed, 8);
  }
  return car;
}

export function pickMistake(personality, random){
  const r = random();
  if(r < 0.45) return 'late-brake';
  if(r < 0.8) return 'swerve';
  return 'hesitate';
}

export function npcInput(car, track, dt, random=Math.random, now=0){
  const p = car.personality || PERSONALITIES[0];
  car.nextMistake -= dt;
  if(car.mistakeT > 0){
    car.mistakeT -= dt;
    if(car.mistakeT <= 0) car.mistake = null;
  }else if(car.nextMistake <= 0){
    car.nextMistake = 3.2 + random() * 5.5;
    if(random() < p.mistake){
      car.mistake = pickMistake(p, random);
      car.mistakeT = 0.45 + random() * 0.55;
    }
  }
  const look = p.look + Math.abs(car.speed) * 0.32;
  const window = upcomingWindow(track, car.s, look);
  let comfort = 38 * p.speedMul * p.skill;
  if(Number.isFinite(window.minRadius)){
    comfort = Math.min(comfort, Math.sqrt(Math.max(4, CAR.grip * window.minRadius)) * (0.72 + 0.4 * p.skill) * p.speedMul);
  }
  if(window.minWidth < 6){
    comfort = Math.min(comfort, (8 + window.minWidth * 1.6) * p.speedMul);
  }
  if(window.sharp) comfort = Math.min(comfort, 16 * p.speedMul);
  if(car.mistake === 'late-brake') comfort *= 1.45;
  if(car.mistake === 'hesitate') comfort *= 0.45;

  let targetLat = ((car.slot % 2) === 0 ? -0.55 : 0.55);
  if(car.mistake === 'swerve') targetLat += (car.slot % 2 === 0 ? -1.7 : 1.7);
  const lookPose = poseAt(track, car.s + look * 0.65, targetLat);
  const toYaw = Math.atan2(lookPose.x - car.x, lookPose.z - car.z);
  let steer = clamp(wrapAngle(toYaw - car.yaw) / 0.45, -1, 1, 0);
  const latErr = (car.lateral || 0) - targetLat;
  steer += clamp(latErr / 2.2, -0.5, 0.5, 0);
  steer = clamp(steer, -1, 1, 0);

  let throttle = 0, brake = 0;
  const diff = comfort - car.speed;
  if(diff > 1.2) throttle = clamp(0.45 + diff / 12, 0, 1, 0);
  else if(diff < -1.2) brake = clamp(-diff / 14, 0, 1, 0);
  else throttle = 0.28;
  if(car.hit > 0.4) brake = Math.max(brake, 0.4);
  return {throttle, brake, steer};
}

export function compareRacers(a, b){
  const af = a.finished ? 1 : 0, bf = b.finished ? 1 : 0;
  if(af !== bf) return bf - af;
  if(af && bf){
    const at = a.finishTime == null ? Infinity : a.finishTime;
    const bt = b.finishTime == null ? Infinity : b.finishTime;
    if(at !== bt) return at - bt;
  }
  if((b.s || 0) !== (a.s || 0)) return (b.s || 0) - (a.s || 0);
  return String(a.id).localeCompare(String(b.id));
}

export function rankRacers(cars){
  const ordered = cars.slice().sort(compareRacers);
  return ordered.map((car, i) => {
    car.place = i + 1;
    return {
      id: car.id,
      name: car.name,
      kind: car.kind,
      place: i + 1,
      s: car.s || 0,
      speed: car.speed || 0,
      finished: !!car.finished,
      finishTime: car.finishTime,
      color: car.color
    };
  });
}

export function createField({track, humans=[{id:'local', name:'你'}], npcSpecs=null, seed=1}={}){
  const road = track || getTrack();
  const list = [];
  const taken = [];
  humans.forEach((h, i) => {
    const slot = h.slot != null ? h.slot : i;
    taken.push(slot);
    list.push(createCar({
      id: h.id, name: h.name || humanLabel(i + 1), kind:'player', slot,
      color: h.color || PLAYER_COLORS[slot % PLAYER_COLORS.length],
      track: road
    }));
  });
  const need = npcCountFor(humans.length);
  const specs = npcSpecs || PERSONALITIES.slice(0, need);
  let cursor = 0;
  for(let n = 0; n < need; n++){
    while(taken.includes(cursor)) cursor++;
    const slot = cursor++;
    const p = specs[n % specs.length];
    list.push(createCar({
      id: 'npc_' + p.id + '_' + slot,
      name: p.name,
      kind:'npc',
      slot,
      color: PLAYER_COLORS[(slot + 3) % PLAYER_COLORS.length],
      personality: p,
      track: road
    }));
  }
  list.sort((a, b) => a.slot - b.slot);
  return list;
}
