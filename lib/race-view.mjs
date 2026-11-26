import {getTrack, poseAt, rightOf, forward, START_LINE_S, GRID_FRONT_S, GRID_LATERAL, LEAD_IN, BARRIER, TRACK_LENGTH} from './race-track.mjs';

export const CHUNK_LENGTH = 240;
export const VIEW_AHEAD = 560;
export const VIEW_BEHIND = 220;
export const CHUNK_STEP = 2.5;
export const ROAD_THICKNESS = 0.5;
export const SHOULDER_WIDTH = 1.85;
export const EMBANK_WIDTH = 8.5;
export const EMBANK_DROP = 5.5;
export const SKIRT_WIDTH = 70;
export const SKIRT_DROP = 32;
export const APRON_WIDTH = 200;
export const APRON_DROP = 95;

function mat(THREE, color, extras={}){
  return new THREE.MeshStandardMaterial({color, roughness:0.62, metalness:0.08, ...extras});
}

function makeSedan(THREE, color){
  const g = new THREE.Group();
  const paint = mat(THREE, color, {metalness:0.35, roughness:0.38});
  const dark = mat(THREE, '#1a1d22', {metalness:0.4, roughness:0.5});
  const glass = mat(THREE, '#9ec4de', {metalness:0.1, roughness:0.08, transparent:true, opacity:0.52});
  const chrome = mat(THREE, '#c5c8ce', {metalness:0.8, roughness:0.22});
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.62, 4.15), paint);
  body.position.y = 0.62;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 1.85), paint);
  cabin.position.set(0, 1.08, -0.15);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 1.15), paint);
  hood.position.set(0, 0.92, 1.22);
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.2, 0.7), paint);
  trunk.position.set(0, 0.9, -1.7);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.08), glass);
  wind.position.set(0, 1.12, 0.78);
  wind.rotation.x = -0.45;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.36, 0.08), glass);
  rearGlass.position.set(0, 1.12, -1.08);
  rearGlass.rotation.x = 0.4;
  const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 1.5), glass);
  sideGlassL.position.set(0.82, 1.1, -0.12);
  const sideGlassR = sideGlassL.clone();
  sideGlassR.position.x = -0.82;
  const lightGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
  const head = mat(THREE, '#f4f0d0', {emissive:'#f4e7a8', emissiveIntensity:0.55, roughness:0.3});
  const tail = mat(THREE, '#a01018', {emissive:'#7a1018', emissiveIntensity:0.35, roughness:0.35});
  const hl = new THREE.Mesh(lightGeo, head); hl.position.set(0.55, 0.62, 2.08);
  const hr = new THREE.Mesh(lightGeo, head); hr.position.set(-0.55, 0.62, 2.08);
  const tl = new THREE.Mesh(lightGeo, tail); tl.position.set(0.58, 0.66, -2.08);
  const tr = new THREE.Mesh(lightGeo, tail); tr.position.set(-0.58, 0.66, -2.08);
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.22), dark);
  bumperF.position.set(0, 0.38, 2.08);
  const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.2), dark);
  bumperR.position.set(0, 0.36, -2.08);
  g.add(body, cabin, hood, trunk, wind, rearGlass, sideGlassL, sideGlassR, hl, hr, tl, tr, bumperF, bumperR);
  const wheels = [];
  const rubber = mat(THREE, '#141414', {roughness:0.7, metalness:0.1});
  const tire = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
  tire.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.24, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const places = [
    [0.82, 0.32, 1.28],
    [-0.82, 0.32, 1.28],
    [0.82, 0.32, -1.28],
    [-0.82, 0.32, -1.28]
  ];
  for(const [x,y,z] of places){
    const w = new THREE.Group();
    w.add(new THREE.Mesh(tire, rubber), new THREE.Mesh(rimGeo, chrome));
    w.position.set(x, y, z);
    g.add(w);
    wheels.push(w);
  }
  g.userData.wheels = wheels;
  g.rotation.order = 'YXZ';
  return g;
}

function pushBoxQuad(pos, norm, uv, idx, a, b, c, d, nx, ny, nz, u0, v0, u1, v1){
  const base = pos.length / 3;
  const verts = [a,b,c,d];
  const uvs = [[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
  for(let i = 0; i < 4; i++){
    pos.push(verts[i][0], verts[i][1], verts[i][2]);
    norm.push(nx, ny, nz);
    uv.push(uvs[i][0], uvs[i][1]);
  }
  idx.push(base, base+1, base+2, base, base+2, base+3);
}

function stripRibbon(pos, norm, uv, idx, leftArr, rightArr, uvFn){
  const start = pos.length / 3 / 2;
  for(let i = 0; i < leftArr.length; i++){
    const L = leftArr[i], R = rightArr[i];
    const dx = R[0]-L[0], dy=R[1]-L[1], dz=R[2]-L[2];
    let nx=0, ny=1, nz=0;
    if(i < leftArr.length-1){
      const ax = leftArr[i+1][0]-L[0], ay=leftArr[i+1][1]-L[1], az=leftArr[i+1][2]-L[2];
      const bx = dx, by=dy, bz=dz;
      nx = ay*bz - az*by;
      ny = az*bx - ax*bz;
      nz = ax*by - ay*bx;
      const len = Math.hypot(nx,ny,nz) || 1;
      nx/=len; ny/=len; nz/=len;
      if(ny < 0){ nx=-nx; ny=-ny; nz=-nz; }
    }
    const [u0,v0,u1,v1] = uvFn(i);
    pos.push(L[0],L[1],L[2], R[0],R[1],R[2]);
    norm.push(nx,ny,nz, nx,ny,nz);
    uv.push(u0,v0, u1,v1);
    if(i>0){
      const a = (i-1)*2, b=a+1, c=a+2, d=a+3;
      idx.push(a,b,c, b,d,c);
    }
  }
}

function makeGeo(THREE, pos, norm, uv, idx){
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if(norm.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  if(uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  if(!norm.length) geo.computeVertexNormals();
  else geo.computeVertexNormals();
  return geo;
}

function sampleChunk(track, s0, s1, step){
  const pts = [];
  const a = Math.max(0, s0);
  const b = Math.min(track.length, s1);
  if(b <= a) return pts;
  for(let s = a; s <= b + 1e-6; s += step){
    pts.push(poseAt(track, Math.min(b, s), 0));
  }
  if(pts[pts.length-1].s < b - 1e-4) pts.push(poseAt(track, b, 0));
  return pts;
}

function buildChunk(THREE, track, mats, s0, s1){
  const pts = sampleChunk(track, s0, s1, CHUNK_STEP);
  if(pts.length < 2) return null;
  const group = new THREE.Group();
  const roadL=[], roadR=[], roadLb=[], roadRb=[];
  const shL=[], shR=[], shL2=[], shR2=[];
  const embL=[], embL2=[], embR=[], embR2=[];
  const markL=[], markR=[], dashL=[], dashR=[];
  const barInnerL=[], barOuterL=[], barTopL=[], barInnerR=[], barOuterR=[], barTopR=[];
  const posts = [];

  for(let i=0;i<pts.length;i++){
    const p = pts[i];
    const r = rightOf(p.yaw);
    const half = p.width/2;
    const yTop = p.y + 0.03;
    const yBot = p.y - ROAD_THICKNESS;
    roadL.push([p.x - r.x*half, yTop, p.z - r.z*half]);
    roadR.push([p.x + r.x*half, yTop, p.z + r.z*half]);
    roadLb.push([p.x - r.x*half, yBot, p.z - r.z*half]);
    roadRb.push([p.x + r.x*half, yBot, p.z + r.z*half]);
    const sh = half + SHOULDER_WIDTH;
    const shy = yTop - 0.06;
    shL.push([p.x - r.x*half, shy, p.z - r.z*half]);
    shL2.push([p.x - r.x*sh, shy - 0.05, p.z - r.z*sh]);
    shR.push([p.x + r.x*half, shy, p.z + r.z*half]);
    shR2.push([p.x + r.x*sh, shy - 0.05, p.z + r.z*sh]);
    const ew = sh + EMBANK_WIDTH;
    embL.push([p.x - r.x*sh, shy - 0.05, p.z - r.z*sh]);
    embL2.push([p.x - r.x*ew, shy - EMBANK_DROP, p.z - r.z*ew]);
    embR.push([p.x + r.x*sh, shy - 0.05, p.z + r.z*sh]);
    embR2.push([p.x + r.x*ew, shy - EMBANK_DROP, p.z + r.z*ew]);

    const edge = half - 0.16;
    markL.push([p.x - r.x*(edge-0.08), yTop+0.012, p.z - r.z*(edge-0.08)]);
    markR.push([p.x - r.x*(edge+0.08), yTop+0.012, p.z - r.z*(edge+0.08)] );
    // I messed mark sides - do both edges later

    const dashOn = Math.floor(p.s / 4.5) % 2 === 0;
    if(dashOn){
      dashL.push([p.x - r.x*0.08, yTop+0.014, p.z - r.z*0.08]);
      dashR.push([p.x + r.x*0.08, yTop+0.014, p.z + r.z*0.08]);
    }else{
      dashL.push(null); dashR.push(null);
    }

    const inner = half + BARRIER.inset;
    const outer = inner + BARRIER.thickness;
    const bh = BARRIER.height;
    barInnerL.push([p.x - r.x*inner, yTop, p.z - r.z*inner]);
    barOuterL.push([p.x - r.x*outer, yTop, p.z - r.z*outer]);
    barTopL.push([p.x - r.x*((inner+outer)/2), yTop+bh, p.z - r.z*((inner+outer)/2)]);
    barInnerR.push([p.x + r.x*inner, yTop, p.z + r.z*inner]);
    barOuterR.push([p.x + r.x*outer, yTop, p.z + r.z*outer]);
    barTopR.push([p.x + r.x*((inner+outer)/2), yTop+bh, p.z + r.z*((inner+outer)/2)]);

    if(i === 0 || (p.s - (pts[0].s) > 0 && Math.floor(p.s / BARRIER.postSpacing) !== Math.floor((pts[Math.max(0,i-1)].s) / BARRIER.postSpacing))){
      posts.push({
        x: p.x - r.x*outer, y: yTop, z: p.z - r.z*outer, yaw: p.yaw
      }, {
        x: p.x + r.x*outer, y: yTop, z: p.z + r.z*outer, yaw: p.yaw
      });
    }
  }

  const uvS = (i, u0, u1) => {
    const v = pts[i].s * 0.14;
    return [u0, v, u1, v];
  };

  function addStrip(a, b, material){
    const pos=[], norm=[], uv=[], idx=[];
    const aa=a.filter(Boolean), bb=b.filter(Boolean);
    if(aa.length<2 || aa.length!==bb.length) return;
    stripRibbon(pos,norm,uv,idx,aa,bb,(i)=>uvS(i,0,1));
    if(idx.length) group.add(new THREE.Mesh(makeGeo(THREE,pos,norm,uv,idx), material));
  }

  addStrip(roadL, roadR, mats.road);
  addStrip(roadL, roadLb, mats.roadSide);
  addStrip(roadR, roadRb, mats.roadSide);
  addStrip(roadLb, roadRb, mats.roadSide);
  addStrip(shL, shL2, mats.shoulder);
  addStrip(shR, shR2, mats.shoulder);
  addStrip(embL, embL2, mats.embank);
  addStrip(embR, embR2, mats.embank);
  const skirtL=[], skirtL2=[], skirtR=[], skirtR2=[];
  const apronL=[], apronL2=[], apronR=[], apronR2=[];
  for(let i=0;i<pts.length;i++){
    const p=pts[i];
    const r=rightOf(p.yaw);
    const half=p.width/2;
    const sh=half + SHOULDER_WIDTH;
    const ew=sh + EMBANK_WIDTH;
    const sw=ew + SKIRT_WIDTH;
    const aw=sw + APRON_WIDTH;
    const yEmb=p.y + 0.03 - 0.06 - 0.05 - EMBANK_DROP;
    const ySkirt=yEmb - SKIRT_DROP;
    const yApron=ySkirt - APRON_DROP;
    skirtL.push([p.x - r.x*ew, yEmb, p.z - r.z*ew]);
    skirtL2.push([p.x - r.x*sw, ySkirt, p.z - r.z*sw]);
    skirtR.push([p.x + r.x*ew, yEmb, p.z + r.z*ew]);
    skirtR2.push([p.x + r.x*sw, ySkirt, p.z + r.z*sw]);
    apronL.push([p.x - r.x*sw, ySkirt, p.z - r.z*sw]);
    apronL2.push([p.x - r.x*aw, yApron, p.z - r.z*aw]);
    apronR.push([p.x + r.x*sw, ySkirt, p.z + r.z*sw]);
    apronR2.push([p.x + r.x*aw, yApron, p.z + r.z*aw]);
  }
  addStrip(skirtL, skirtL2, mats.skirt);
  addStrip(skirtR, skirtR2, mats.skirt);
  addStrip(apronL, apronL2, mats.apron);
  addStrip(apronR, apronR2, mats.apron);

  // edge lines
  const epos=[], enorm=[], euv=[], eidx=[];
  const leftEdgeA=[], leftEdgeB=[], rightEdgeA=[], rightEdgeB=[];
  for(const p of pts){
    const r = rightOf(p.yaw);
    const half = p.width/2;
    const y = p.y + 0.045;
    const e = half - 0.18;
    leftEdgeA.push([p.x-r.x*(e-0.07), y, p.z-r.z*(e-0.07)]);
    leftEdgeB.push([p.x-r.x*(e+0.07), y, p.z-r.z*(e+0.07)]);
    rightEdgeA.push([p.x+r.x*(e-0.07), y, p.z+r.z*(e-0.07)]);
    rightEdgeB.push([p.x+r.x*(e+0.07), y, p.z+r.z*(e+0.07)]);
  }
  addStrip(leftEdgeA, leftEdgeB, mats.edge);
  addStrip(rightEdgeA, rightEdgeB, mats.edge);

  // dashed center, split by nulls
  let runA=[], runB=[];
  const flushDash=()=>{
    if(runA.length>=2) addStrip(runA, runB, mats.stripe);
    runA=[]; runB=[];
  };
  for(let i=0;i<dashL.length;i++){
    if(dashL[i]){ runA.push(dashL[i]); runB.push(dashR[i]); }
    else flushDash();
  }
  flushDash();

  // solid barriers: inner/top/outer walls as boxes along the ribbon
  function addBarrier(inner, outer, top, sideSign){
    const pos=[], norm=[], uv=[], idx=[];
    for(let i=0;i<inner.length-1;i++){
      const i0=inner[i], i1=inner[i+1], o0=outer[i], o1=outer[i+1];
      const t0=top[i], t1=top[i+1];
      // inner face
      pushBoxQuad(pos,norm,uv,idx,
        [i0[0],i0[1],i0[2]], [i1[0],i1[1],i1[2]], [i1[0],t1[1],i1[2]], [i0[0],t0[1],i0[2]],
        0,0,0, 0, pts[i].s*0.2, 1, pts[i+1].s*0.2);
      // outer face
      pushBoxQuad(pos,norm,uv,idx,
        [o0[0],o0[1],o0[2]], [o0[0],t0[1],o0[2]], [o1[0],t1[1],o1[2]], [o1[0],o1[1],o1[2]],
        0,0,0, 0, pts[i].s*0.2, 1, pts[i+1].s*0.2);
      // top face
      pushBoxQuad(pos,norm,uv,idx,
        [i0[0],t0[1],i0[2]], [i1[0],t1[1],i1[2]], [o1[0],t1[1],o1[2]], [o0[0],t0[1],o0[2]],
        0,1,0, 0, pts[i].s*0.2, 1, pts[i+1].s*0.2);
    }
    if(idx.length) group.add(new THREE.Mesh(makeGeo(THREE,pos,norm,uv,idx), mats.barrier));
  }
  addBarrier(barInnerL, barOuterL, barTopL, -1);
  addBarrier(barInnerR, barOuterR, barTopR, 1);

  if(posts.length){
    const dummy = new THREE.Object3D();
    const inst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(BARRIER.postSize, BARRIER.height + 0.2, BARRIER.postSize),
      mats.post, posts.length
    );
    for(let i=0;i<posts.length;i++){
      const p = posts[i];
      dummy.position.set(p.x, p.y + (BARRIER.height + 0.2)/2, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }
  group.userData.s0 = s0;
  group.userData.s1 = s1;
  group.userData.samples = pts.length;
  group.userData.posts = posts.length;
  return group;
}

function makeGate(THREE, color){
  const g = new THREE.Group();
  const post = mat(THREE, '#d8d5cf', {metalness:0.3, roughness:0.4});
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.28), post);
  const right = left.clone();
  left.position.set(-7.2, 2.2, 0);
  right.position.set(7.2, 2.2, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.4, 0.4), post);
  beam.position.y = 4.35;
  const board = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 0.14), mat(THREE, color, {roughness:0.5}));
  board.position.y = 4.35;
  g.add(left, right, beam, board);
  return g;
}


function buildHinterland(THREE, track, mats){
  const group = new THREE.Group();
  const origin = poseAt(track, 0, 0);
  const f = forward(origin.yaw);
  const r = rightOf(origin.yaw);
  const grade = origin.grade || -0.026;
  const pts=[];
  // continue the mountain behind s=0 (uphill), 220m back
  for(let b=0; b<=220; b+=6){
    pts.push({
      x: origin.x - f.x * b,
      y: origin.y - grade * b,
      z: origin.z - f.z * b,
      yaw: origin.yaw
    });
  }
  // also a few samples forward so it tucks under the first chunk
  for(let s=6; s<=80; s+=8){
    const p=poseAt(track, s, 0);
    pts.push({x:p.x,y:p.y,z:p.z,yaw:p.yaw});
  }
  function addWide(inner, outer, drop0, drop1, material){
    const L=[], R=[], L2=[], R2=[];
    for(const p of pts){
      const rr = rightOf(p.yaw);
      L.push([p.x - rr.x*inner, p.y - drop0, p.z - rr.z*inner]);
      L2.push([p.x - rr.x*outer, p.y - drop1, p.z - rr.z*outer]);
      R.push([p.x + rr.x*inner, p.y - drop0, p.z + rr.z*inner]);
      R2.push([p.x + rr.x*outer, p.y - drop1, p.z + rr.z*outer]);
    }
    function strip(a,b){
      const pos=[], norm=[], uv=[], idx=[];
      for(let i=0;i<a.length;i++){
        pos.push(a[i][0],a[i][1],a[i][2], b[i][0],b[i][1],b[i][2]);
        norm.push(0,1,0,0,1,0);
        uv.push(0,i*0.2,1,i*0.2);
        if(i>0){
          const k=(i-1)*2;
          idx.push(k,k+1,k+2, k+1,k+3,k+2);
        }
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, material));
    }
    strip(L,L2); strip(R,R2);
  }
  addWide(4, 20, 0.2, 8, mats.embank);
  addWide(20, 90, 8, 40, mats.skirt);
  addWide(90, 280, 40, 140, mats.hinter);
  // cap the end of the back slope so it doesn't look like a floating wafer
  const back=pts[Math.floor(220/6)];
  if(back){
    const rr=rightOf(back.yaw);
    const y=back.y;
    const ring=[20,90,280];
    const drops=[8,40,140];
    // simple fan at the back
    const pos=[], idx=[];
    pos.push(back.x, y-1, back.z);
    let v=1;
    for(let i=0;i<ring.length;i++){
      for(const side of [-1,1]){
        pos.push(back.x + rr.x*side*ring[i] - f.x*8, y-drops[i], back.z + rr.z*side*ring[i] - f.z*8);
      }
    }
    // loose triangles from center
    idx.push(0,1,2, 0,2,3, 0,3,4, 0,4,5, 0,5,6);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, mats.hinter));
  }
  return group;
}

export function createRaceView(THREE, canvas, textures={}){
  const track = textures.track || getTrack();
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
  renderer.setClearColor(0x8eb8de, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace || THREE.sRGBEncoding;
  if(renderer.toneMapping != null) renderer.toneMapping = THREE.ACESFilmicToneMapping || renderer.toneMapping;
  renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8eb8de');
  scene.fog = new THREE.Fog('#8eb8de', 90, 460);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 640);

  const hemi = new THREE.HemisphereLight('#e8f2ff', '#5a4a32', 0.95);
  const sun = new THREE.DirectionalLight('#fff3d6', 1.35);
  sun.position.set(-40, 90, 20);
  scene.add(hemi, sun);

  const roadMat = mat(THREE, '#3a3d42', {roughness:0.78, metalness:0.05});
  if(textures.asphalt){
    textures.asphalt.wrapS = textures.asphalt.wrapT = THREE.RepeatWrapping;
    textures.asphalt.anisotropy = 4;
    textures.asphalt.colorSpace = THREE.SRGBColorSpace || textures.asphalt.encoding;
    textures.asphalt.repeat.set(1, 1);
    roadMat.map = textures.asphalt;
    roadMat.color.set('#ffffff');
  }
  if(textures.asphaltRough){
    textures.asphaltRough.wrapS = textures.asphaltRough.wrapT = THREE.RepeatWrapping;
    roadMat.roughnessMap = textures.asphaltRough;
  }
  if(textures.asphaltNorm){
    textures.asphaltNorm.wrapS = textures.asphaltNorm.wrapT = THREE.RepeatWrapping;
    roadMat.normalMap = textures.asphaltNorm;
  }
  const mats = {
    road: roadMat,
    roadSide: mat(THREE, '#2c2e32', {roughness:0.9, metalness:0.04}),
    shoulder: mat(THREE, '#8a7b63', {roughness:0.95, metalness:0}),
    embank: mat(THREE, '#4c5d38', {roughness:0.97, metalness:0}),
    skirt: mat(THREE, '#5a6740', {roughness:0.98, metalness:0}),
    apron: mat(THREE, '#6a6f4e', {roughness:0.99, metalness:0}),
    hinter: mat(THREE, '#58633d', {roughness:0.98, metalness:0}),
    edge: mat(THREE, '#d7b84a', {roughness:0.5, metalness:0}),
    stripe: mat(THREE, '#f2f0e6', {roughness:0.5, metalness:0}),
    barrier: mat(THREE, '#cfc8b8', {metalness:0.22, roughness:0.48}),
    post: mat(THREE, '#6b6e74', {metalness:0.45, roughness:0.4})
  };

  const world = new THREE.Group();
  scene.add(world);
  const hinter = buildHinterland(THREE, track, mats);
  scene.add(hinter);
  const chunks = new Map();
  let lastChunkKey = '';
  const stats = {chunks:0, samples:0, posts:0, rebuilt:0};

  function neededIds(s){
    const a = Math.max(0, s - VIEW_BEHIND);
    const b = Math.min(track.length, s + VIEW_AHEAD);
    const i0 = Math.floor(a / CHUNK_LENGTH);
    const i1 = Math.floor(Math.max(a, b-0.01) / CHUNK_LENGTH);
    const ids = [];
    for(let i=i0;i<=i1;i++) ids.push(i);
    return ids;
  }

  function syncChunks(s){
    const ids = neededIds(s);
    const key = ids.join(',');
    if(key === lastChunkKey) return stats;
    lastChunkKey = key;
    const keep = new Set(ids);
    for(const [id, mesh] of chunks){
      if(!keep.has(id)){
        world.remove(mesh);
        mesh.traverse(obj => {
          if(obj.geometry) obj.geometry.dispose();
        });
        chunks.delete(id);
      }
    }
    for(const id of ids){
      if(chunks.has(id)) continue;
      const s0 = id * CHUNK_LENGTH;
      const s1 = Math.min(track.length, s0 + CHUNK_LENGTH);
      const mesh = buildChunk(THREE, track, mats, s0, s1);
      if(!mesh) continue;
      world.add(mesh);
      chunks.set(id, mesh);
      stats.rebuilt++;
    }
    stats.chunks = chunks.size;
    stats.samples = 0; stats.posts = 0;
    for(const mesh of chunks.values()){
      stats.samples += mesh.userData.samples || 0;
      stats.posts += mesh.userData.posts || 0;
    }
    return stats;
  }

  const startGate = makeGate(THREE, '#b42318');
  const startPose = poseAt(track, START_LINE_S, 0);
  startGate.position.set(startPose.x, startPose.y, startPose.z);
  startGate.rotation.y = startPose.yaw;
  scene.add(startGate);
  const finishGate = makeGate(THREE, '#1f3f73');
  const finishPose = poseAt(track, Math.max(0, track.length - 1.5), 0);
  finishGate.position.set(finishPose.x, finishPose.y, finishPose.z);
  finishGate.rotation.y = finishPose.yaw;
  scene.add(finishGate);
  const band = new THREE.Mesh(new THREE.BoxGeometry(Math.max(8, finishPose.width), 0.05, 1.8), mat(THREE, '#111'));
  band.position.set(finishPose.x, finishPose.y + 0.05, finishPose.z);
  band.rotation.y = finishPose.yaw;
  scene.add(band);

  // trees only in the visible window, instanced pool
  const TREE_MAX = 70;
  const treeDummy = new THREE.Object3D();
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.05, 2.3, 7), mat(THREE, '#2c5730', {roughness:0.88}), TREE_MAX);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 1.2, 5), mat(THREE, '#5a3a22', {roughness:0.9}), TREE_MAX);
  scene.add(trunks, crowns);
  let lastTreeS = -9999;
  function syncTrees(s){
    if(Math.abs(s - lastTreeS) < 18) return;
    lastTreeS = s;
    const a = Math.max(0, s - VIEW_BEHIND - 20);
    const b = Math.min(track.length, s + VIEW_AHEAD + 20);
    let placed = 0;
    for(let k = 0; k < 200 && placed < TREE_MAX; k++){
      const ts = a + (k * 19) % Math.max(1, (b - a));
      const side = k % 2 === 0 ? -1 : 1;
      const base = poseAt(track, ts, 0);
      const pose = poseAt(track, ts, side * (base.width/2 + 5.2 + (k%4)*0.7));
      const scale = 0.85 + (k%4)*0.12;
      treeDummy.position.set(pose.x, pose.y + 0.6*scale, pose.z);
      treeDummy.rotation.set(0, (k*0.7)%Math.PI, 0);
      treeDummy.scale.setScalar(scale);
      treeDummy.updateMatrix();
      trunks.setMatrixAt(placed, treeDummy.matrix);
      treeDummy.position.y = pose.y + 2.1*scale;
      treeDummy.updateMatrix();
      crowns.setMatrixAt(placed, treeDummy.matrix);
      placed++;
    }
    trunks.count = placed;
    crowns.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
  }

  const cars = new Map();
  function ensureCar(racer){
    let mesh = cars.get(racer.id);
    if(!mesh){
      mesh = makeSedan(THREE, racer.color || '#c62828');
      scene.add(mesh);
      cars.set(racer.id, mesh);
    }
    return mesh;
  }

  const spawn = poseAt(track, GRID_FRONT_S, -GRID_LATERAL);
  const spawnFwd = forward(spawn.yaw);
  const camRoad = poseAt(track, Math.max(0, spawn.s - 8.4), -GRID_LATERAL);
  const camPos = new THREE.Vector3(
    spawn.x - spawnFwd.x * 8.4,
    camRoad.y + 2.7,
    spawn.z - spawnFwd.z * 8.4
  );
  camera.position.copy(camPos);
  const look = new THREE.Vector3(spawn.x + spawnFwd.x * 12, spawn.y + 1.05, spawn.z + spawnFwd.z * 12);
  camera.lookAt(look);

  function update(snapshot, dt){
    const player = snapshot.player;
    const s = player ? player.s : 0;
    syncChunks(s);
    syncTrees(s);
    const nearStart = s < (GRID_FRONT_S + 220);
    const nearFinish = s > track.length - 400;
    startGate.visible = nearStart;
    finishGate.visible = nearFinish;
    band.visible = nearFinish;
    const list = snapshot.cars || [];
    const seen = new Set();
    for(const racer of list){
      seen.add(racer.id);
      const mesh = ensureCar(racer);
      mesh.position.set(racer.x, racer.y, racer.z);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.set(racer.pitch || 0, racer.yaw, 0);
      const wheels = mesh.userData.wheels || [];
      const spin = (racer.speed || 0) / 0.32 * (dt || 0);
      for(let i = 0; i < wheels.length; i++){
        wheels[i].rotation.x -= spin;
        if(i < 2) wheels[i].rotation.y = -(racer.steer || 0) * 0.85;
      }
      mesh.visible = true;
    }
    for(const [id, mesh] of cars){
      if(!seen.has(id)) mesh.visible = false;
    }
    if(player){
      const f = forward(player.yaw);
      const pitch = player.pitch || 0;
      const fwdY = -Math.sin(pitch);
      const fwdH = Math.cos(pitch);
      const idealX = player.x - f.x * 8.4 * fwdH;
      const idealZ = player.z - f.z * 8.4 * fwdH;
      const idealY = player.y + 2.7 - fwdY * 8.4;
      const k = 1 - Math.exp(-6 * Math.max(0.001, dt || 0.016));
      camPos.x += (idealX - camPos.x) * k;
      camPos.y += (idealY - camPos.y) * k;
      camPos.z += (idealZ - camPos.z) * k;
      camera.position.copy(camPos);
      look.set(player.x + f.x * 12 * fwdH, player.y + 1.05 + fwdY * 12, player.z + f.z * 12 * fwdH);
      camera.lookAt(look);
    }
  }

  function resize(){
    const parent = canvas.parentElement || canvas;
    const w = Math.max(1, Math.floor(parent.clientWidth || canvas.clientWidth || 1));
    const h = Math.max(1, Math.floor(parent.clientHeight || canvas.clientHeight || 1));
    canvas.width = w;
    canvas.height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const mobile = w < 800;
    renderer.setPixelRatio(Math.min(mobile ? 1.2 : 1.75, window.devicePixelRatio || 1));
  }

  function render(){ renderer.render(scene, camera); }

  function dispose(){
    renderer.dispose();
    scene.traverse(obj => {
      if(obj.geometry) obj.geometry.dispose();
      if(obj.material){
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for(const m of mats) m.dispose?.();
      }
    });
    cars.clear();
    chunks.clear();
  }

  // initial chunks at start
  syncChunks(GRID_FRONT_S);

  resize();
  return {update, resize, render, dispose, scene, camera, renderer, syncChunks, stats, CHUNK_LENGTH, VIEW_AHEAD, track};
}

export const HINTERLAND_BACK = 220;
export const HINTERLAND_HALF = 280;

export function startCameraAnchor(track, back=8.4){
  const spawn = poseAt(track, GRID_FRONT_S, -GRID_LATERAL);
  const f = forward(spawn.yaw);
  const camS = Math.max(0, spawn.s - back);
  const camRoad = poseAt(track, camS, -GRID_LATERAL);
  return {
    x: spawn.x - f.x * back,
    y: camRoad.y + 2.7,
    z: spawn.z - f.z * back,
    lookX: spawn.x + f.x * 12,
    lookY: spawn.y + 1.05,
    lookZ: spawn.z + f.z * 12,
    s: camS,
    spawnS: spawn.s
  };
}

export function visibleWindow(s, length){
  const from = Math.max(0, s - VIEW_BEHIND);
  const to = Math.min(length, s + VIEW_AHEAD);
  const i0 = Math.floor(from / CHUNK_LENGTH);
  const i1 = Math.floor(Math.max(from, to - 0.01) / CHUNK_LENGTH);
  const ids = [];
  for(let i=i0;i<=i1;i++) ids.push(i);
  return {from, to, ids};
}

export function terrainHalfWidth(roadWidth=12){
  return roadWidth/2 + SHOULDER_WIDTH + EMBANK_WIDTH + SKIRT_WIDTH + APRON_WIDTH;
}
