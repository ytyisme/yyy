import {RECIPE, START_Y, TRACK_LENGTH, LEAD_IN, GRID_FRONT_S, START_LINE_S} from './race-track-recipe.mjs';

export {START_Y, TRACK_LENGTH, RECIPE, LEAD_IN, GRID_FRONT_S, START_LINE_S};
export const GRID_ROW_GAP = 6.5;
export const GRID_LATERAL = 1.75;
export const FIELD_SIZE = 10;
export const BARRIER = {thickness:0.42, height:1.15, postSpacing:3.2, postSize:0.2, inset:0.02};

export function clamp(value, lo, hi, fallback=0){
  const n = Number(value);
  if(!Number.isFinite(n)) return fallback;
  return Math.min(hi, Math.max(lo, n));
}

export function wrapAngle(a){
  let x = a;
  while(x > Math.PI) x -= Math.PI * 2;
  while(x < -Math.PI) x += Math.PI * 2;
  return x;
}

export function lerpAngle(a, b, t){
  return a + wrapAngle(b - a) * t;
}

export function forward(yaw){
  return {x:Math.sin(yaw), z:Math.cos(yaw)};
}

export function rightOf(yaw){
  return {x:Math.cos(yaw), z:-Math.sin(yaw)};
}

export function segmentLength(seg){
  if(seg.type === 'straight') return Number(seg.length) || 0;
  return Math.abs((Number(seg.radius) || 0) * (Number(seg.angleDeg) || 0) * Math.PI / 180);
}

export function segmentDeltaY(seg){
  const len = segmentLength(seg);
  if(len <= 0) return 0;
  if(seg.transition && Number.isFinite(seg.startGrade) && Number.isFinite(seg.endGrade)){
    return (seg.startGrade + seg.endGrade) / 2 * len;
  }
  return (Number(seg.grade) || 0) * len;
}

function gradeAt(seg, t){
  if(seg.transition && Number.isFinite(seg.startGrade) && Number.isFinite(seg.endGrade)){
    return seg.startGrade + (seg.endGrade - seg.startGrade) * t;
  }
  return Number(seg.grade) || 0;
}

function widthAt(seg, t){
  const a = Number(seg.width) || 10;
  const b = Number.isFinite(seg.endWidth) ? seg.endWidth : a;
  return a + (b - a) * t;
}

export function compileTrack(recipe=RECIPE, startY=START_Y){
  let x = 0, y = startY, z = 0, yaw = 0, s = 0;
  const segments = [];
  for(const raw of recipe){
    const length = segmentLength(raw);
    const angle = (Number(raw.angleDeg) || 0) * Math.PI / 180;
    const compiled = {
      ...raw,
      length,
      angle,
      x0:x, y0:y, z0:z, yaw0:yaw, s0:s,
      dy: segmentDeltaY(raw)
    };
    if(raw.type === 'arc'){
      const R = Number(raw.radius) || 1;
      const sign = angle >= 0 ? 1 : -1;
      const rt = rightOf(yaw);
      compiled.cx = x + rt.x * R * sign;
      compiled.cz = z + rt.z * R * sign;
      compiled.radius = R;
      compiled.sign = sign;
      yaw = wrapAngle(yaw + angle);
      const r1 = rightOf(yaw);
      x = compiled.cx - r1.x * R * sign;
      z = compiled.cz - r1.z * R * sign;
    }else{
      x += Math.sin(yaw) * length;
      z += Math.cos(yaw) * length;
    }
    y += compiled.dy;
    s += length;
    compiled.x1 = x; compiled.y1 = y; compiled.z1 = z; compiled.yaw1 = yaw; compiled.s1 = s;
    segments.push(compiled);
  }
  const length = Math.abs(s - TRACK_LENGTH) < 1e-6 ? TRACK_LENGTH : s;
  if(segments.length) segments[segments.length - 1].s1 = length;
  return {segments, length, startY};
}

let cached = null;
export function getTrack(){
  if(!cached) cached = compileTrack();
  return cached;
}

export function resetTrackCache(){
  cached = null;
}

export function segmentIndexAt(track, s){
  const list = track.segments;
  const ss = clamp(s, 0, track.length, 0);
  let lo = 0, hi = list.length - 1;
  while(lo < hi){
    const mid = (lo + hi) >> 1;
    if(list[mid].s1 <= ss && mid < list.length - 1) lo = mid + 1;
    else hi = mid;
  }
  const i = clamp(lo, 0, list.length - 1, 0);
  if(ss < list[i].s0 && i > 0) return i - 1;
  return i;
}

export function poseAt(track, s, lateral=0){
  const list = track.segments;
  if(!list.length) return {x:0,y:track.startY||0,z:0,yaw:0,s:0,lateral,width:12,radius:Infinity,grade:0,narrow:false,sharp:false};
  const ss = clamp(s, 0, track.length, 0);
  const seg = list[segmentIndexAt(track, ss)];
  const len = Math.max(1e-9, seg.length);
  const t = clamp((ss - seg.s0) / len, 0, 1, 0);
  let x, z, yaw;
  if(seg.type === 'arc'){
    const ang = seg.yaw0 + seg.angle * t;
    yaw = wrapAngle(ang);
    const r = rightOf(yaw);
    x = seg.cx - r.x * seg.radius * seg.sign;
    z = seg.cz - r.z * seg.radius * seg.sign;
  }else{
    yaw = seg.yaw0;
    x = seg.x0 + Math.sin(yaw) * (ss - seg.s0);
    z = seg.z0 + Math.cos(yaw) * (ss - seg.s0);
  }
  const y = seg.y0 + (seg.y1 - seg.y0) * t;
  const rt = rightOf(yaw);
  const width = widthAt(seg, t);
  return {
    x: x + rt.x * lateral,
    y,
    z: z + rt.z * lateral,
    yaw,
    s: ss,
    lateral,
    width,
    radius: seg.type === 'arc' ? seg.radius : Infinity,
    grade: gradeAt(seg, t),
    narrow: !!seg.narrow,
    sharp: !!seg.sharp
  };
}

function closestOnSegment(seg, x, z){
  if(seg.type === 'arc'){
    const dx = x - seg.cx, dz = z - seg.cz;
    const dist = Math.hypot(dx, dz) || 1e-9;
    const R = seg.radius;
    // angle of vector from center to point, convert to yaw along the arc
    // point on circle: pos = center - right(yaw)*R*sign
    // right = (cos yaw, -sin yaw), so center - right*R*sign = (cx - cos*R*sign, cz + sin*R*sign)
    // vector from center to point on path = (-cos*R*sign, sin*R*sign)
    // For a query, find yaw that minimizes distance to the arc, clamped to the angle range.
    const sign = seg.sign;
    // yaw from the formula: vx = -cos(yaw)*R*sign, vz = sin(yaw)*R*sign
    // atan2(vz, vx) etc. Solve: 
    // x = cx - cos(yaw)*R*sign => cos(yaw) = (cx-x)/(R*sign)
    // z = cz + sin(yaw)*R*sign => sin(yaw) = (z-cz)/(R*sign)
    const sinY = (z - seg.cz) / (R * sign);
    const cosY = (seg.cx - x) / (R * sign);
    let yaw = Math.atan2(sinY, cosY);
    // clamp yaw into [yaw0, yaw0+angle] along the shorter signed span
    const a0 = seg.yaw0;
    const a1 = seg.yaw0 + seg.angle;
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    // unwrap yaw near the arc
    while(yaw < lo - Math.PI) yaw += Math.PI * 2;
    while(yaw > hi + Math.PI) yaw -= Math.PI * 2;
    const clamped = clamp(yaw, lo, hi, a0);
    const used = clamped;
    const r = rightOf(used);
    const px = seg.cx - r.x * R * sign;
    const pz = seg.cz - r.z * R * sign;
    const span = seg.angle === 0 ? 0 : (used - a0) / seg.angle;
    const t = clamp(span, 0, 1, 0);
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    return {t, x:px, z:pz, yaw:wrapAngle(used), d2};
  }
  const fx = Math.sin(seg.yaw0), fz = Math.cos(seg.yaw0);
  const vx = x - seg.x0, vz = z - seg.z0;
  const along = vx * fx + vz * fz;
  const t = clamp(along / Math.max(1e-9, seg.length), 0, 1, 0);
  const px = seg.x0 + fx * t * seg.length;
  const pz = seg.z0 + fz * t * seg.length;
  const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
  return {t, x:px, z:pz, yaw:seg.yaw0, d2};
}

export function projectPoint(track, x, z, hintS=null){
  const list = track.segments;
  if(!list.length) return poseAt(track, 0, 0);
  let start = 0, end = list.length - 1;
  if(hintS != null && Number.isFinite(hintS)){
    const i = segmentIndexAt(track, hintS);
    start = Math.max(0, i - 4);
    end = Math.min(list.length - 1, i + 6);
  }
  let best = null;
  const scan = (a, b) => {
    for(let i = a; i <= b; i++){
      const hit = closestOnSegment(list[i], x, z);
      if(!best || hit.d2 < best.hit.d2){
        best = {hit, i};
      }
    }
  };
  scan(start, end);
  // If no hint or the closest is at a window edge and still far, scan all.
  if(hintS == null || !best || (best.hit.d2 > 400 && (best.i === start || best.i === end))){
    scan(0, list.length - 1);
  }
  const seg = list[best.i];
  const t = best.hit.t;
  const y = seg.y0 + (seg.y1 - seg.y0) * t;
  const yaw = best.hit.yaw;
  const r = rightOf(yaw);
  const lateral = (x - best.hit.x) * r.x + (z - best.hit.z) * r.z;
  const width = widthAt(seg, t);
  const s = seg.s0 + t * seg.length;
  return {
    x: best.hit.x,
    y,
    z: best.hit.z,
    yaw,
    s,
    lateral,
    width,
    radius: seg.type === 'arc' ? seg.radius : Infinity,
    grade: gradeAt(seg, t),
    dist: Math.sqrt(best.hit.d2),
    narrow: !!seg.narrow,
    sharp: !!seg.sharp,
    onTrack: Math.abs(lateral) <= width / 2
  };
}

export function slopeAt(track, s){
  const a = poseAt(track, s, 0);
  const b = poseAt(track, Math.min(track.length, s + 6), 0);
  const ds = b.s - a.s;
  return ds > 1e-6 ? (b.y - a.y) / ds : 0;
}

export function upcomingWindow(track, s, ahead){
  const from = poseAt(track, s, 0);
  let minWidth = from.width;
  let minRadius = from.radius;
  let sharp = from.sharp;
  let narrow = from.narrow;
  const steps = 8;
  for(let i = 1; i <= steps; i++){
    const p = poseAt(track, s + ahead * (i / steps), 0);
    minWidth = Math.min(minWidth, p.width);
    minRadius = Math.min(minRadius, p.radius);
    sharp = sharp || p.sharp;
    narrow = narrow || p.narrow;
  }
  return {minWidth, minRadius, sharp, narrow};
}

export function gridPose(track, slot, field=FIELD_SIZE){
  const index = clamp(Math.floor(slot), 0, field - 1, 0);
  const row = Math.floor(index / 2);
  const col = index % 2;
  const lateral = col === 0 ? -GRID_LATERAL : GRID_LATERAL;
  const s = GRID_FRONT_S - row * GRID_ROW_GAP;
  return poseAt(track, s, lateral);
}

export function hasNarrowSection(track){
  return track.segments.some(s => s.narrow || s.width < 5.5);
}

export function hasSharpCorner(track){
  return track.segments.some(s => s.sharp || (s.type === 'arc' && s.radius < 20));
}

export function longSlopeDrop(track, along=10000){
  const start = poseAt(track, 8, 0);
  const later = poseAt(track, Math.min(track.length, start.s + along), 0);
  return {startY:start.y, laterY:later.y, drop:start.y - later.y, along:later.s - start.s};
}

export function profileFeatures(track){
  let shortUp = 0, longDown = 0, run = 0, sign = 0, runStartS = 0, runDy = 0;
  const flush = (s1) => {
    const L = s1 - runStartS;
    if(sign > 0 && L >= 280 && L <= 900 && runDy / Math.max(L,1) > 0.03) shortUp++;
    if(sign < 0 && L >= 2000 && runDy / Math.max(L,1) < -0.03) longDown++;
  };
  for(const seg of track.segments){
    const g = seg.length ? seg.dy / seg.length : 0;
    const sg = g > 0.012 ? 1 : (g < -0.012 ? -1 : 0);
    if(sg !== sign){
      flush(seg.s0);
      sign = sg;
      runStartS = seg.s0;
      runDy = 0;
    }
    runDy += seg.dy;
  }
  flush(track.length);
  return {shortUp, longDown, length:track.length};
}

export function sampleStations(track, stations){
  return stations.map(s => {
    const p = poseAt(track, s, 0);
    return {s:p.s, x:p.x, y:p.y, z:p.z, yaw:p.yaw, width:p.width, grade:p.grade};
  });
}

export function cameraFollowS(s, back=8.4){
  return s - back;
}

export function rangeFeatures(track, s0, s1, opts={}){
  const minAng = opts.minAng ?? 18;
  const maxR = opts.maxR ?? 180;
  let turnDeg=0, turns=0, shortUp=0, shortUpLen=0, gradeChanges=0, maxStraight=0, run=0, prev=null;
  const events=[];
  for(const seg of track.segments){
    const overlap = Math.max(0, Math.min(seg.s1, s1) - Math.max(seg.s0, s0));
    if(overlap <= 1e-9) continue;
    const g = seg.length ? seg.dy / seg.length : 0;
    if(seg.type === 'arc'){
      const ang = Math.abs(seg.angleDeg || (seg.angle * 180 / Math.PI));
      const r = seg.radius || Infinity;
      turnDeg += ang;
      if((ang >= minAng && r <= maxR) || (ang >= 25 && r <= 260)){
        turns++;
        events.push({s:seg.s0, type:'turn', angle:ang, radius:r, length:seg.length});
      }
      run = 0;
    }else if(!seg.transition){
      run += overlap;
      if(run > maxStraight) maxStraight = run;
    }else{
      run = 0;
    }
    if(g > 0.025 && seg.length >= 80){ shortUp++; shortUpLen += overlap; }
    if(prev != null && Math.abs(g - prev) > 0.02 && !seg.transition) gradeChanges++;
    if(!seg.transition) prev = g;
  }
  return {turns, turnDeg, shortUp, shortUpLen, gradeChanges, maxStraight, length:s1-s0, events};
}

export function startGridCoverage(track, field=FIELD_SIZE, cameraBack=8.4){
  const slots=[];
  for(let i=0;i<field;i++){
    const pose = gridPose(track, i, field);
    const proj = projectPoint(track, pose.x, pose.z, pose.s);
    slots.push({
      slot:i, s:pose.s, y:pose.y,
      onTrack: !!proj.onTrack && Math.abs(proj.s - pose.s) < 0.08,
      dist:proj.dist, width:pose.width, lateral:proj.lateral
    });
  }
  const front = slots[0];
  const rear = slots[slots.length-1];
  const camS = cameraFollowS(front.s, cameraBack);
  const behindCam = poseAt(track, Math.max(0, camS - 25), 0);
  const behindRear = poseAt(track, Math.max(0, rear.s - 20), 0);
  return {
    slots, front, rear, camS,
    roadBehindCamera: behindCam.s > 0 && behindCam.width >= 10,
    roadBehindRear: rear.s - 0 >= 150,
    leadIn: rear.s,
    startY: poseAt(track, front.s, 0).y
  };
}
