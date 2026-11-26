import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getTrack, poseAt, projectPoint, gridPose, hasNarrowSection,
  hasSharpCorner, longSlopeDrop, START_LINE_S, GRID_FRONT_S, GRID_LATERAL, LEAD_IN,
  TRACK_LENGTH, BARRIER, profileFeatures, resetTrackCache,
  startGridCoverage, rangeFeatures
} from '../lib/race-track.mjs';
import {
  formatSpeed, npcCountFor, stepCar, createCar, recoverCar, npcInput,
  rankRacers, createField, PERSONALITIES, clamp, COUNTDOWN_SECONDS,
  RACE_BUILD_ID, roadAttitude, wheelBottomWorld, WHEEL
} from '../lib/race-car.mjs';
import {createRaceGame, PHASE} from '../lib/race.mjs';
import {CHUNK_LENGTH, VIEW_AHEAD, VIEW_BEHIND, SKIRT_WIDTH, APRON_WIDTH, HINTERLAND_BACK, HINTERLAND_HALF, startCameraAnchor, visibleWindow, terrainHalfWidth} from '../lib/race-view.mjs';

resetTrackCache();
const track = getTrack();

function drive(car, input, seconds, canMove=true, t0=10){
  let t = t0;
  const dt = 1 / 30;
  for(let i = 0; i < seconds / dt; i++){
    t += dt;
    stepCar(car, input, dt, track, canMove, t);
  }
  return car;
}

test('build id and exact 200 km length', () => {
  assert.equal(RACE_BUILD_ID, 'race-20261121b');
  assert.equal(TRACK_LENGTH, 200000);
  assert.equal(track.length, 200000);
  assert.ok(track.segments.length < 3500, 'must stay segment-based, got ' + track.segments.length);
  assert.ok(!track.samples, 'must not densify the whole 200 km');
});

test('start is a super-long downhill, later has short ups and long downs', () => {
  const drop = longSlopeDrop(track, 10000);
  assert.ok(drop.startY > 500, drop.startY);
  assert.ok(drop.drop > 250, 'opening drop ' + drop.drop);
  assert.equal(drop.along, 10000);
  const g0 = poseAt(track, GRID_FRONT_S, 0);
  const g8 = poseAt(track, GRID_FRONT_S + 8000, 0);
  assert.ok(g0.y - g8.y > 200, 'grid 8km drop ' + (g0.y - g8.y));
  const shortSegs = track.segments.filter(s => {
    const g = s.length ? s.dy / s.length : 0;
    return g > 0.025 && s.length >= 80 && s.length <= 900;
  });
  const earlyShort = shortSegs.filter(s => s.s0 < GRID_FRONT_S + 2000);
  const laterShort = shortSegs.filter(s => s.s0 > 20000);
  assert.ok(earlyShort.length >= 1, 'early short up ' + earlyShort.length);
  assert.ok(laterShort.length >= 10, 'later short up ' + laterShort.length);
  const feats = profileFeatures(track);
  assert.ok(feats.longDown >= 3, 'long downhill runs ' + feats.longDown);
});

test('track keeps narrow sections and sharp corners, including later on', () => {
  assert.equal(hasNarrowSection(track), true);
  assert.equal(hasSharpCorner(track), true);
  const laterNarrow = track.segments.filter(s => s.narrow && s.s0 > 30000);
  const laterSharp = track.segments.filter(s => s.sharp && s.s0 > 30000);
  assert.ok(laterNarrow.length >= 2, laterNarrow.length);
  assert.ok(laterSharp.length >= 2, laterSharp.length);
});

test('sampled stations stay on the path and later grades still change', () => {
  const stations = [0, GRID_FRONT_S, 10000, 50000, 100000, 150000, 199000, 200000];
  const grades = [];
  for(const s of stations){
    const p = poseAt(track, s, 0);
    const pr = projectPoint(track, p.x, p.z);
    assert.ok(pr.dist < 0.05, 'project drift at ' + s + ' dist=' + pr.dist);
    assert.ok(Math.abs(pr.s - p.s) < 0.05, 's mismatch at ' + s);
    grades.push(p.grade);
  }
  const later = grades.slice(2);
  assert.ok(later.some(g => g < -0.03), 'later downhill missing ' + later);
  assert.ok(later.some(g => g > 0.03), 'later uphill missing ' + later);
});

test('progress is along the track, not straight-line distance', () => {
  const early = poseAt(track, 40, 0);
  const late = poseAt(track, 150000, 0);
  const finish = poseAt(track, track.length, 0);
  const cheater = {id:'cheat', s:30, finished:false, _euclid: Math.hypot(early.x - finish.x, early.z - finish.z)};
  const racer = {id:'racer', s:150000, finished:false};
  const ranks = rankRacers([cheater, racer]);
  assert.equal(ranks[0].id, 'racer');
  assert.equal(ranks[1].id, 'cheat');
  const proj = projectPoint(track, late.x, late.z);
  assert.ok(Math.abs(proj.s - late.s) < 2);
});

test('finished racers rank by finish time, then unfinished by progress', () => {
  const ranks = rankRacers([
    {id:'slow', s:track.length, finished:true, finishTime:9000, kind:'npc', name:'NPC 认真'},
    {id:'fast', s:track.length, finished:true, finishTime:7000, kind:'player', name:'你'},
    {id:'mid', s:80000, finished:false, kind:'npc', name:'NPC 新手'}
  ]);
  assert.deepEqual(ranks.map(r => r.id), ['fast', 'slow', 'mid']);
  assert.equal(ranks[0].place, 1);
});

test('speed label matches the requested format', () => {
  assert.equal(formatSpeed(35 / 3.6), '35 km/h');
  assert.equal(formatSpeed(0), '0 km/h');
  assert.equal(formatSpeed(NaN), '0 km/h');
  assert.equal(formatSpeed(Infinity), '0 km/h');
});

test('field fills to 10 with clearly marked NPCs', () => {
  assert.equal(npcCountFor(1), 9);
  assert.equal(npcCountFor(3), 7);
  assert.equal(npcCountFor(10), 0);
  const field = createField({track, humans:[{id:'you', name:'你'}]});
  assert.equal(field.length, 10);
  assert.equal(field.filter(c => c.kind === 'npc').length, 9);
  assert.ok(field.every(c => c.kind !== 'npc' || c.name.startsWith('NPC ')));
  assert.equal(PERSONALITIES.length, 9);
});

test('countdown locks movement until go', () => {
  let t = 0;
  const game = createRaceGame({now:() => t, track});
  game.beginLocalRace();
  assert.equal(game.state.phase, PHASE.countdown);
  const startS = game.state.player.s;
  const startX = game.state.player.x;
  t = 1.2;
  game.tick(0.2, {throttle:1, brake:0, steer:0});
  assert.equal(game.state.phase, PHASE.countdown);
  assert.equal(game.state.player.speed, 0);
  assert.ok(Math.abs(game.state.player.x - startX) < 0.001);
  assert.ok(Math.abs(game.state.player.s - startS) < 0.001);
  t = 3.05;
  game.tick(0.05, {throttle:1, brake:0, steer:0});
  assert.equal(game.state.phase, PHASE.racing);
  for(let i = 0; i < 30; i++){
    t += 1 / 30;
    game.tick(1 / 30, {throttle:1, brake:0, steer:0});
  }
  assert.ok(game.state.player.speed > 8, 'should launch after go, speed=' + game.state.player.speed);
  assert.ok(game.state.player.s > startS + 2);
  assert.equal(COUNTDOWN_SECONDS, 3);
});

test('downhill throttle builds speed, braking slows the car', () => {
  const downhill = track.segments.find(s => s.length >= 150 && (s.dy / s.length) < -0.045 && s.s0 > 600);
  assert.ok(downhill, 'need a long downhill stretch to test acceleration');
  const pose = poseAt(track, downhill.s0 + 8, 0);
  const car = createCar({id:'p', kind:'player', slot:0, track});
  car.x = pose.x; car.y = pose.y; car.z = pose.z; car.yaw = pose.yaw; car.s = pose.s; car.speed = 0;
  drive(car, {throttle:1, brake:0, steer:0}, 4, true, 10);
  const fast = car.speed;
  assert.ok(fast > 20, 'expected a downhill run, speed=' + fast);
  drive(car, {throttle:0, brake:1, steer:0}, 1.2, true, 14);
  assert.ok(car.speed < fast - 8, 'brake should cut speed ' + car.speed + ' vs ' + fast);
});

test('narrow or sharp section is unsafe at high speed without braking', () => {
  const sharp = track.segments.find(s => s.sharp && s.radius < 20 && s.s0 > 100);
  assert.ok(sharp);
  const pose = poseAt(track, Math.max(0, sharp.s0 - 10), 0);
  const reckless = createCar({id:'reckless', kind:'player', slot:0, track});
  reckless.x = pose.x; reckless.y = pose.y; reckless.z = pose.z; reckless.yaw = pose.yaw;
  reckless.s = pose.s; reckless.speed = 42;
  let hits = 0;
  const dt = 1 / 40;
  for(let i = 0; i < 80; i++){
    stepCar(reckless, {throttle:1, brake:0, steer:0}, dt, track, true, 20 + i * dt);
    if(reckless.hit > 0.2 || reckless.recovering > 0) hits++;
  }
  const careful = createCar({id:'careful', kind:'player', slot:0, track});
  careful.x = pose.x; careful.y = pose.y; careful.z = pose.z; careful.yaw = pose.yaw;
  careful.s = pose.s; careful.speed = 11;
  let carefulHits = 0;
  for(let i = 0; i < 80; i++){
    stepCar(careful, {throttle:0.15, brake:0.15, steer:0}, dt, track, true, 20 + i * dt);
    if(careful.hit > 0.4 || careful.recovering > 0) carefulHits++;
  }
  assert.ok(hits > 0, 'high speed should get punished in the narrow or after it');
  assert.ok(carefulHits < hits, 'slowing down should be safer');
});

test('off-track recovery does not lock the car', () => {
  const car = createCar({id:'p', kind:'player', slot:0, track});
  const pose = poseAt(track, 80, 0);
  car.x = pose.x + 40; car.z = pose.z + 40; car.s = 80; car.speed = 30;
  recoverCar(car, track);
  assert.ok(car.recovering > 0);
  assert.ok(car.speed < 10);
  const on = projectPoint(track, car.x, car.z);
  assert.ok(on.dist < 2);
  const before = car.s;
  drive(car, {throttle:1, brake:0, steer:0}, 1.5, true, 40);
  assert.ok(car.s >= before);
});

test('NPC AI can advance without teleporting and may make mistakes', () => {
  const field = createField({track, humans:[{id:'you', name:'你'}]});
  const npc = field.find(c => c.kind === 'npc' && c.personality?.id === 'rash') || field.find(c => c.kind === 'npc');
  const start = npc.s;
  let sawMistake = false;
  const dt = 1 / 20;
  let t = 0;
  for(let i = 0; i < 20 * 18; i++){
    t += dt;
    const input = npcInput(npc, track, dt, () => 0, t);
    const prev = npc.s;
    stepCar(npc, input, dt, track, true, t);
    const ds = npc.s - prev;
    assert.ok(ds < 8, 'NPC teleported or jumped along the track: ' + ds);
    if(npc.mistake) sawMistake = true;
  }
  assert.ok(npc.s > start + 30, 'NPC should drive forward, s=' + npc.s);
  assert.equal(npc.kind, 'npc');
  assert.ok(npc.name.startsWith('NPC '));
  assert.equal(sawMistake, true);
});

test('NPCs are not labeled as online players in local snapshots', () => {
  let t = 0;
  const game = createRaceGame({now:() => t, track});
  game.beginLocalRace();
  t = 3.1;
  game.tick(0.1, {throttle:0, brake:0, steer:0});
  const snap = game.snapshot();
  assert.equal(snap.cars.filter(c => c.kind === 'npc').length, 9);
  assert.equal(snap.online, false);
  assert.ok(snap.netNote.includes('NPC'));
});

test('clamp treats non-finite values as fallback', () => {
  assert.equal(clamp(NaN, -1, 1, 0), 0);
  assert.equal(clamp(Infinity, -1, 1, 0), 0);
  assert.equal(clamp(2, -1, 1, 0), 1);
});

test('finish records a place and restart begins a new countdown', () => {
  let t = 0;
  const game = createRaceGame({now:() => t, track});
  game.beginLocalRace();
  t = 3.05;
  game.tick(0.05, {});
  const car = game.state.player;
  const near = poseAt(track, track.length - 0.5, 0);
  car.x = near.x; car.y = near.y; car.z = near.z; car.yaw = near.yaw; car.s = near.s; car.speed = 8;
  t = 80;
  game.tick(0.2, {throttle:0.2, brake:0, steer:0});
  assert.equal(game.state.phase, PHASE.finished);
  assert.ok(game.state.result.place >= 1);
  assert.ok(game.state.player.finished);
  game.restartLocal();
  assert.equal(game.state.phase, PHASE.countdown);
  assert.equal(game.state.player.finished, false);
  assert.ok(game.state.player.s < START_LINE_S);
});

test('car pitch follows the slope and wheels stay on the pavement', () => {
  const downhill = poseAt(track, 2000, 0);
  assert.ok(downhill.grade < -0.03, downhill.grade);
  const att = roadAttitude(track, 2000, 0);
  assert.ok(att.pitch > 0.03, 'nose should pitch down on a descent, pitch=' + att.pitch);
  const car = {x:att.x, y:att.y, z:att.z, yaw:att.yaw, pitch:att.pitch, s:2000};
  for(const front of [true, false]){
    const bottom = wheelBottomWorld(car, 1, front);
    const road = poseAt(track, 2000 + (front ? WHEEL.frontZ : WHEEL.rearZ), WHEEL.halfTrack);
    assert.ok(Math.abs(bottom.y - road.y) < 0.03, 'wheel gap ' + (bottom.y - road.y) + ' front=' + front);
  }
  const up = track.segments.find(s => s.s0 > 5000 && s.length >= 80 && s.dy / s.length > 0.04);
  assert.ok(up);
  const mid = up.s0 + up.length / 2;
  const upAtt = roadAttitude(track, mid, 0);
  assert.ok(upAtt.pitch < -0.02, 'nose should pitch up on a climb, pitch=' + upAtt.pitch);
  const upCar = {x:upAtt.x, y:upAtt.y, z:upAtt.z, yaw:upAtt.yaw, pitch:upAtt.pitch, s:mid};
  const upFront = wheelBottomWorld(upCar, 1, true);
  const upRoad = poseAt(track, mid + WHEEL.frontZ, WHEEL.halfTrack);
  assert.ok(Math.abs(upFront.y - upRoad.y) < 0.04, 'uphill front gap ' + (upFront.y - upRoad.y));
});

test('barriers are thick, tall, and have posts', () => {
  assert.ok(BARRIER.thickness >= 0.35, BARRIER.thickness);
  assert.ok(BARRIER.height >= 1.0, BARRIER.height);
  assert.ok(BARRIER.postSpacing <= 4, BARRIER.postSpacing);
  assert.ok(BARRIER.postSize >= 0.16, BARRIER.postSize);
});

test('visible geometry is windowed, not the whole 200 km', () => {
  const windowM = VIEW_AHEAD + VIEW_BEHIND;
  const chunks = Math.ceil(windowM / CHUNK_LENGTH) + 1;
  assert.ok(chunks <= 6, 'too many visible chunks ' + chunks);
  const samplesPerChunk = CHUNK_LENGTH / 2.5 + 2;
  const visibleSamples = chunks * samplesPerChunk;
  assert.ok(visibleSamples < 800, 'visible samples ' + visibleSamples);
  assert.ok(track.length / 1.5 > 100000, 'a naive dense mesh would be huge');
  const t0 = Date.now();
  for(let i = 0; i < 4000; i++){
    poseAt(track, (i * 47.3) % track.length, 0);
  }
  const poseMs = Date.now() - t0;
  const t1 = Date.now();
  const pts = [0, 1e4, 5e4, 1e5, 1.5e5, 1.99e5].map(s => poseAt(track, s, 0));
  for(let i = 0; i < 800; i++){
    const p = pts[i % pts.length];
    projectPoint(track, p.x, p.z, p.s);
  }
  const projMs = Date.now() - t1;
  assert.ok(poseMs < 400, 'poseAt 4000 should stay cheap, took ' + poseMs + 'ms');
  assert.ok(projMs < 400, 'projectPoint 800 should stay cheap, took ' + projMs + 'ms');
});


test('every start-grid slot sits on continuous pavement with road behind the field', () => {
  const cov = startGridCoverage(track);
  assert.equal(cov.slots.length, 10);
  for(const slot of cov.slots){
    assert.equal(slot.onTrack, true, 'slot ' + slot.slot + ' off pavement dist=' + slot.dist);
    assert.ok(slot.s >= 250, 'slot too close to s=0: ' + slot.s);
    assert.ok(slot.width >= 10, slot.width);
  }
  assert.equal(cov.front.s, GRID_FRONT_S);
  assert.ok(cov.rear.s <= GRID_FRONT_S);
  assert.ok(cov.roadBehindRear, 'not enough road behind the last row');
  assert.ok(cov.roadBehindCamera, 'no road behind the start camera');
  assert.ok(LEAD_IN >= 400, LEAD_IN);
  assert.ok(cov.rear.s - 0 >= 200, 'lead-in behind rear is only ' + cov.rear.s);
  const behind = poseAt(track, cov.rear.s - 20, 0);
  const proj = projectPoint(track, behind.x, behind.z, behind.s);
  assert.ok(proj.onTrack && proj.dist < 0.05);
});

test('start camera and streaming window cover the grid, not a void cut', () => {
  const cam = startCameraAnchor(track);
  assert.ok(cam.s > 200, 'camera still hangs off the start cut, s=' + cam.s);
  const underCam = poseAt(track, cam.s, -GRID_LATERAL);
  const proj = projectPoint(track, cam.x, cam.z, cam.s);
  assert.ok(proj.onTrack, 'camera not over pavement, dist=' + proj.dist);
  assert.ok(Math.abs(underCam.y - (cam.y - 2.7)) < 0.08, 'camera height off road ' + (underCam.y - (cam.y - 2.7)));
  const win = visibleWindow(GRID_FRONT_S, track.length);
  assert.ok(win.from < cam.s - 20, 'window does not reach behind camera');
  assert.ok(win.ids[0] === 0, 'first chunk should include the lead-in, ids=' + win.ids);
  const rearS = gridPose(track, 9).s;
  assert.ok(win.from <= rearS && win.to >= START_LINE_S);
  const side = terrainHalfWidth(12);
  assert.ok(side >= 250, 'mountain apron too narrow ' + side);
  assert.ok(SKIRT_WIDTH >= 50 && APRON_WIDTH >= 150);
  assert.ok(HINTERLAND_BACK >= 200 && HINTERLAND_HALF >= 200);
  assert.ok(VIEW_BEHIND >= 200);
});

test('first kilometre after the grid already has turns and grade changes', () => {
  const feats = rangeFeatures(track, GRID_FRONT_S, GRID_FRONT_S + 1000);
  assert.ok(feats.turns >= 5, 'first 1 km turns ' + feats.turns + ' ' + JSON.stringify(feats.events));
  assert.ok(feats.turnDeg >= 150, 'first 1 km turnDeg ' + feats.turnDeg);
  assert.ok(feats.shortUp >= 1, 'first 1 km short up ' + feats.shortUp);
  assert.ok(feats.gradeChanges >= 4, 'first 1 km grades ' + feats.gradeChanges);
  assert.ok(feats.maxStraight <= 200, 'first 1 km max straight ' + feats.maxStraight);
  assert.ok(feats.events[0].s < GRID_FRONT_S + 80, 'first turn too late ' + feats.events[0].s);
});

test('full 200 km keeps dense turns and elevation changes', () => {
  const feats = rangeFeatures(track, 0, track.length);
  assert.equal(track.length, 200000);
  assert.ok(feats.turns >= 600, 'full turns ' + feats.turns);
  assert.ok(feats.turnDeg >= 20000, feats.turnDeg);
  assert.ok(feats.maxStraight <= 400, 'long flat ' + feats.maxStraight);
  assert.ok(feats.shortUp >= 40, 'short ups ' + feats.shortUp);
  assert.ok(feats.gradeChanges >= 80, feats.gradeChanges);
  const ten = rangeFeatures(track, GRID_FRONT_S, GRID_FRONT_S + 10000);
  assert.ok(ten.turns >= 30, 'first 10 km turns ' + ten.turns);
  assert.ok(ten.shortUp >= 1, 'first 10 km should not be a single downhill');
});

test('streaming chunks meet without gaps at seams and around the start', () => {
  for(let i=1;i<track.segments.length;i++){
    const a=track.segments[i-1], b=track.segments[i];
    assert.ok(Math.abs(a.s1 - b.s0) < 1e-6, 'segment gap at ' + b.s0);
  }
  const step=0.5;
  for(const s0 of [0, GRID_FRONT_S - 20, CHUNK_LENGTH, CHUNK_LENGTH*2, 100000, 199900]){
    let prev=poseAt(track, s0, 0);
    for(let s=s0+step;s<=s0+CHUNK_LENGTH+2;s+=step){
      if(s>track.length) break;
      const p=poseAt(track, s, 0);
      const d=Math.hypot(p.x-prev.x, p.y-prev.y, p.z-prev.z);
      assert.ok(d < step*1.15 + 0.02, 'seam jump ' + d + ' at ' + s);
      prev=p;
    }
  }
});


test('JS and Python share the same stations and start grid', async () => {
  const {execFileSync} = await import('node:child_process');
  const raw = execFileSync('python3', ['tests/race_protocol_test.py', 'track'], {encoding:'utf8', cwd: new URL('..', import.meta.url).pathname});
  const line = raw.split('\n').find(l => l.startsWith('PY_TRACK '));
  assert.ok(line, raw);
  const py = JSON.parse(line.slice('PY_TRACK '.length));
  assert.equal(py.length, 200000);
  assert.equal(py.gridFrontS, GRID_FRONT_S);
  assert.equal(py.startLineS, START_LINE_S);
  for(const [key, st] of Object.entries(py.stations)){
    const js = poseAt(track, Number(st.s), 0);
    assert.ok(Math.abs(js.x - st.x) < 1e-5, 'x '+key);
    assert.ok(Math.abs(js.y - st.y) < 1e-5, 'y '+key);
    assert.ok(Math.abs(js.z - st.z) < 1e-5, 'z '+key);
  }
  for(let i=0;i<10;i++){
    const js = gridPose(track, i);
    const pySlot = py.grid[i];
    assert.ok(Math.abs(js.s - pySlot.s) < 1e-6, 'grid s '+i);
    assert.ok(Math.abs(js.x - pySlot.x) < 1e-5 && Math.abs(js.z - pySlot.z) < 1e-5, 'grid xz '+i);
  }
});
